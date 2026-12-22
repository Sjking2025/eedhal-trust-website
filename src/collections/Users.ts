import {
  APIError,
  type Access,
  type CollectionAfterChangeHook,
  type CollectionAfterLoginHook,
  type CollectionBeforeLoginHook,
  type CollectionConfig,
  type FieldAccess,
  type PayloadRequest,
} from 'payload';
import {
  hasPermission,
  isStaffRole,
  recordAuditEvent,
  STAFF_ROLES,
  verifyTotpCode,
  type StaffRole,
} from '@/auth';
import type { LedgerQueryClient } from '@/db/ledgerService';

export interface StaffUserRecord {
  id: number | string;
  email: string;
  name?: string | null;
  role: StaffRole;
  isActive?: boolean | null;
  mfaEnabled?: boolean | null;
  mfaSecret?: string | null;
  lastActivityAt?: string | null;
}

function getAuditExecutorFromRequest(req: PayloadRequest): LedgerQueryClient | null {
  const ctxClient = req.context?.auditClient as LedgerQueryClient | undefined;
  if (ctxClient && typeof ctxClient.query === 'function') {
    return ctxClient;
  }

  const dbPool = (req.payload?.db as { pool?: LedgerQueryClient } | undefined)?.pool;
  if (dbPool && typeof dbPool.query === 'function') {
    return dbPool;
  }

  return null;
}

function extractClientIp(req: PayloadRequest): string | undefined {
  const forwarded = req.headers?.get?.('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim();
  }
  return req.headers?.get?.('x-real-ip') ?? undefined;
}

function extractTotpCode(req: PayloadRequest): string {
  const headerCode = req.headers?.get?.('x-mfa-totp');
  if (typeof headerCode === 'string' && headerCode.trim()) {
    return headerCode.trim();
  }
  const dataCode = (req.data as { totpCode?: unknown } | undefined)?.totpCode;
  if (typeof dataCode === 'string' && dataCode.trim()) {
    return dataCode.trim();
  }
  return '';
}

const isAdminAccess: Access = ({ req }) =>
  Boolean(req.user && hasPermission((req.user as { role?: unknown }).role, 'users', 'update'));

const isAdminFieldAccess: FieldAccess = ({ req }) =>
  Boolean(req.user && hasPermission((req.user as { role?: unknown }).role, 'users', 'update'));

export const verifyStaffMfaBeforeLogin: CollectionBeforeLoginHook<StaffUserRecord> = async ({
  req,
  user,
}) => {
  if (user.isActive === false) {
    throw new APIError('Staff account is inactive.', 403);
  }

  if (!isStaffRole(user.role)) {
    throw new APIError('Invalid staff role assignment.', 403);
  }

  // All staff logins require MFA unless explicitly disabled for controlled bootstrap only.
  const requiresMfa = user.mfaEnabled !== false;
  if (!requiresMfa) {
    return user;
  }

  const totpCode = extractTotpCode(req);
  const secret = user.mfaSecret?.trim() ?? '';
  const isValidTotp = Boolean(secret && totpCode && verifyTotpCode(secret, totpCode));

  if (!isValidTotp) {
    const auditExecutor = getAuditExecutorFromRequest(req);
    if (auditExecutor) {
      await recordAuditEvent(auditExecutor, {
        actorUserId: String(user.id),
        actorRole: user.role,
        action: 'SIGN_IN_MFA_FAILED',
        targetTable: 'users',
        targetId: String(user.id),
        metadata: {
          email: user.email,
          reason: secret ? 'invalid_or_missing_totp' : 'mfa_not_enrolled',
        },
        ipAddress: extractClientIp(req),
      }).catch(() => undefined);
    }
    throw new APIError('Valid MFA TOTP verification code is required.', 403);
  }

  return user;
};

export const auditStaffLoginAfterLogin: CollectionAfterLoginHook<StaffUserRecord> = async ({
  req,
  user,
}) => {
  const auditExecutor = getAuditExecutorFromRequest(req);
  if (auditExecutor) {
    await recordAuditEvent(auditExecutor, {
      actorUserId: String(user.id),
      actorRole: isStaffRole(user.role) ? user.role : 'System',
      action: 'SIGN_IN',
      targetTable: 'users',
      targetId: String(user.id),
      metadata: {
        email: user.email,
        mfaVerified: user.mfaEnabled !== false,
      },
      ipAddress: extractClientIp(req),
    });
  }
  return user;
};

export const auditUserRoleChangeAfterChange: CollectionAfterChangeHook<StaffUserRecord> = async ({
  doc,
  operation,
  previousDoc,
  req,
}) => {
  if (operation !== 'update' && operation !== 'create') {
    return doc;
  }

  const roleChanged = operation === 'create' || previousDoc?.role !== doc.role;
  const activeChanged = operation === 'update' && previousDoc?.isActive !== doc.isActive;
  const mfaChanged = operation === 'update' && previousDoc?.mfaEnabled !== doc.mfaEnabled;

  if (!roleChanged && !activeChanged && !mfaChanged) {
    return doc;
  }

  const auditExecutor = getAuditExecutorFromRequest(req);
  if (auditExecutor) {
    const actor = req.user as { id?: number | string; role?: unknown } | undefined;
    await recordAuditEvent(auditExecutor, {
      actorUserId: actor?.id !== undefined ? String(actor.id) : String(doc.id),
      actorRole: isStaffRole(actor?.role) ? actor.role : 'System',
      action: 'ROLE_CHANGE',
      targetTable: 'users',
      targetId: String(doc.id),
      metadata: {
        operation,
        previousRole: previousDoc?.role ?? null,
        newRole: doc.role,
        previousIsActive: previousDoc?.isActive ?? null,
        newIsActive: doc.isActive ?? true,
        previousMfaEnabled: previousDoc?.mfaEnabled ?? null,
        newMfaEnabled: doc.mfaEnabled ?? true,
      },
      ipAddress: extractClientIp(req),
    });
  }

  return doc;
};

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
  },
  auth: {
    tokenExpiration: 1800,
    useSessions: true,
    maxLoginAttempts: 5,
    lockTime: 900_000,
    cookies: {
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
    },
  },
  access: {
    admin: ({ req }) => {
      const user = req.user as { isActive?: boolean; role?: unknown } | undefined;
      return Boolean(user && user.isActive !== false && isStaffRole(user.role));
    },
    read: ({ req }) => {
      if (!req.user) {
        return false;
      }
      const user = req.user as { id: number | string; role?: unknown };
      if (hasPermission(user.role, 'users', 'read')) {
        return true;
      }
      return {
        id: {
          equals: user.id,
        },
      };
    },
    create: isAdminAccess,
    update: isAdminAccess,
    delete: isAdminAccess,
  },
  hooks: {
    beforeLogin: [verifyStaffMfaBeforeLogin],
    afterLogin: [auditStaffLoginAfterLogin],
    afterChange: [auditUserRoleChangeAfterChange],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'Auditor',
      options: [...STAFF_ROLES],
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'isActive',
      type: 'checkbox',
      required: true,
      defaultValue: true,
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'mfaEnabled',
      type: 'checkbox',
      required: true,
      defaultValue: true,
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'mfaSecret',
      type: 'text',
      hidden: true,
      access: {
        read: () => false,
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'lastActivityAt',
      type: 'date',
      access: {
        update: isAdminFieldAccess,
      },
    },
  ],
};

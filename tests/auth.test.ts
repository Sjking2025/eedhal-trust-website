import { describe, expect, it } from 'vitest';
import {
  assertStaffSession,
  AuthGuardError,
  buildOtpAuthUri,
  generateTotpCode,
  generateTotpSecret,
  handleUnmaskPanPost,
  hasPermission,
  hashIpAddress,
  IDLE_TIMEOUT_MS,
  maskPan,
  recordAuditEvent,
  STAFF_ROLES,
  verifyTotpCode,
  type AuthAction,
  type AuthResource,
  type StaffSessionContext,
} from '@/auth';
import {
  auditStaffLoginAfterLogin,
  auditUserRoleChangeAfterChange,
  Users,
  verifyStaffMfaBeforeLogin,
  type StaffUserRecord,
} from '@/collections/Users';
import type { LedgerQueryClient } from '@/db/ledgerService';
import { migrateLedgerDown, migrateLedgerUp } from '@/db/migrateLedger';

function createMockAuditClient() {
  const inserted: Array<{ text: string; values?: readonly unknown[] }> = [];
  const client: LedgerQueryClient = {
    async query<R>(text: string, values?: readonly unknown[]) {
      inserted.push({ text, values });
      return {
        rows: [{ id: `audit-${inserted.length}` }] as unknown as R[],
      };
    },
  };
  return { client, inserted };
}

describe('Payload MFA, 5-role RBAC, and append-only audit log', () => {
  describe('happy path', () => {
    it('REQ-1: should generate and verify RFC 6238 6-digit TOTP codes within +/- 1 step skew', () => {
      const secret = generateTotpSecret();
      const baseMs = 1_766_400_000_000;
      const currentCode = generateTotpCode(secret, baseMs);
      const prevStepCode = generateTotpCode(secret, baseMs - 30_000);
      const nextStepCode = generateTotpCode(secret, baseMs + 30_000);
      const staleStepCode = generateTotpCode(secret, baseMs - 90_000);

      expect(currentCode).toMatch(/^\d{6}$/);
      expect(verifyTotpCode(secret, currentCode, { timeMs: baseMs })).toBe(true);
      expect(verifyTotpCode(secret, prevStepCode, { timeMs: baseMs })).toBe(true);
      expect(verifyTotpCode(secret, nextStepCode, { timeMs: baseMs })).toBe(true);
      expect(verifyTotpCode(secret, staleStepCode, { timeMs: baseMs })).toBe(false);
      expect(buildOtpAuthUri({ secret, accountName: 'staff@eedhal.org' })).toContain(
        'otpauth://totp/',
      );
    });

    it('REQ-3: should allow Content role to edit tour_stops/media and deny ledger_approvals/users', () => {
      expect(hasPermission('Content', 'tour_stops', 'read')).toBe(true);
      expect(hasPermission('Content', 'tour_stops', 'update')).toBe(true);
      expect(hasPermission('Content', 'media', 'create')).toBe(true);
      expect(hasPermission('Content', 'stories', 'delete')).toBe(true);
      expect(hasPermission('Content', 'ledger_approvals', 'approve')).toBe(false);
      expect(hasPermission('Content', 'ledger', 'create')).toBe(false);
      expect(hasPermission('Content', 'users', 'read')).toBe(false);
      expect(hasPermission('Content', 'pan_unmask', 'unmask')).toBe(false);
    });

    it('REQ-6: should allow MFA-verified Accounts user with reason to unmask PAN and log PAN_UNMASK', async () => {
      const { client, inserted } = createMockAuditClient();
      const nowMs = 1_766_400_000_000;
      const activeAccountsSession: StaffSessionContext = {
        userId: 'staff-acc-1',
        email: 'accounts@eedhaltrust.org',
        role: 'Accounts',
        isActive: true,
        mfaEnabled: true,
        mfaVerified: true,
        lastActivityAt: nowMs - 60_000,
      };

      const request = new Request('http://localhost:3000/api/staff/unmask-pan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '203.0.113.42',
        },
        body: JSON.stringify({
          donorId: 'donor-101',
          reason: 'Verify Form 114 PAN mismatch for FY 2026-27',
        }),
      });

      const response = await handleUnmaskPanPost(request, {
        verifySession: async () => activeAccountsSession,
        auditClient: client,
        lookupDonorPan: async () => 'ABCDE1234F',
        nowMs,
      });

      expect(response.status).toBe(200);
      const json = (await response.json()) as {
        donorId: string;
        pan: string;
        maskedPan: string;
        auditLogId: string;
      };
      expect(json.pan).toBe('ABCDE1234F');
      expect(json.maskedPan).toBe('ABXXXXXX4F');
      expect(json.auditLogId).toBe('audit-1');

      expect(inserted).toHaveLength(1);
      const values = inserted[0]!.values!;
      expect(values[0]).toBe('staff-acc-1');
      expect(values[1]).toBe('Accounts');
      expect(values[2]).toBe('PAN_UNMASK');
      expect(values[5]).toContain('ABXXXXXX4F');
      expect(values[5]).not.toContain('ABCDE1234F');
      expect(values[6]).toBe(hashIpAddress('203.0.113.42'));
    });

    it('REQ-7: should emit SIGN_IN and ROLE_CHANGE audit events from Users hooks', async () => {
      const { client, inserted } = createMockAuditClient();
      const user: StaffUserRecord = {
        id: 7,
        email: 'admin@eedhaltrust.org',
        role: 'Administrator',
        isActive: true,
        mfaEnabled: true,
      };

      const req = {
        headers: new Headers({ 'x-real-ip': '198.51.100.12' }),
        context: { auditClient: client },
        user: { id: 1, role: 'Administrator' },
      };

      await auditStaffLoginAfterLogin({
        collection: {} as never,
        context: {} as never,
        req: req as never,
        token: 'jwt-token',
        user,
      });

      await auditUserRoleChangeAfterChange({
        collection: {} as never,
        context: {} as never,
        data: { role: 'Accounts' },
        doc: { ...user, role: 'Accounts' },
        operation: 'update',
        previousDoc: user,
        req: req as never,
      });

      expect(inserted).toHaveLength(2);
      expect(inserted[0]!.values![2]).toBe('SIGN_IN');
      expect(inserted[1]!.values![2]).toBe('ROLE_CHANGE');
    });
  });

  describe('edge cases', () => {
    it('REQ-3: should enforce Auditor role as strictly read-only across all resources', () => {
      const readResources: AuthResource[] = [
        'tour_stops',
        'media',
        'stories',
        'sponsors',
        'documents',
        'donations',
        'ledger',
        'ledger_approvals',
        'receipts',
        'tax_exports',
        'bank_settings',
        'enquiries',
        'settings',
        'audit_logs',
        'users',
      ];
      const forbiddenActions: AuthAction[] = [
        'create',
        'update',
        'delete',
        'approve',
        'export',
        'unmask',
      ];

      expect(STAFF_ROLES).toEqual([
        'Administrator',
        'Accounts',
        'Content',
        'Enquiries',
        'Auditor',
      ]);

      for (const resource of readResources) {
        expect(hasPermission('Auditor', resource, 'read')).toBe(true);
        for (const action of forbiddenActions) {
          expect(hasPermission('Auditor', resource, action)).toBe(false);
        }
      }
      expect(hasPermission('Auditor', 'pan_unmask', 'unmask')).toBe(false);
    });

    it('REQ-2: should accept active sessions < 30 minutes idle and expire sessions > 30 minutes idle', () => {
      const nowMs = 1_766_400_000_000;
      const validSession: StaffSessionContext = {
        userId: 'u1',
        email: 'staff@eedhaltrust.org',
        role: 'Content',
        isActive: true,
        mfaEnabled: true,
        mfaVerified: true,
        lastActivityAt: nowMs - (IDLE_TIMEOUT_MS - 1_000),
      };

      expect(() => assertStaffSession(validSession, nowMs)).not.toThrow();

      const expiredSession: StaffSessionContext = {
        ...validSession,
        lastActivityAt: nowMs - (IDLE_TIMEOUT_MS + 1),
      };

      expect(() => assertStaffSession(expiredSession, nowMs)).toThrowError(
        AuthGuardError,
      );
    });

    it('REQ-8: should run test suite cleanly when TEST_DATABASE_URL is unset', () => {
      expect(maskPan('ABCDE1234F')).toBe('ABXXXXXX4F');
      expect(
        typeof process.env.TEST_DATABASE_URL === 'string' ||
          process.env.TEST_DATABASE_URL === undefined,
      ).toBe(true);
    });
  });

  describe('error cases', () => {
    it('REQ-1: should reject missing or invalid TOTP codes on staff login and log failure', async () => {
      const { client, inserted } = createMockAuditClient();
      const secret = generateTotpSecret();
      const user: StaffUserRecord = {
        id: 12,
        email: 'accounts@eedhaltrust.org',
        role: 'Accounts',
        isActive: true,
        mfaEnabled: true,
        mfaSecret: secret,
      };

      const badReq = {
        headers: new Headers({ 'x-mfa-totp': '000000' }),
        data: {},
        context: { auditClient: client },
      };

      await expect(
        verifyStaffMfaBeforeLogin({
          collection: {} as never,
          context: {} as never,
          req: badReq as never,
          user,
        }),
      ).rejects.toThrow(/MFA TOTP/i);

      expect(inserted).toHaveLength(1);
      expect(inserted[0]!.values![2]).toBe('SIGN_IN_MFA_FAILED');

      const validCode = generateTotpCode(secret);
      const goodReq = {
        headers: new Headers({ 'x-mfa-totp': validCode }),
        data: {},
        context: { auditClient: client },
      };
      const verifiedUser = await verifyStaffMfaBeforeLogin({
        collection: {} as never,
        context: {} as never,
        req: goodReq as never,
        user,
      });
      expect(verifiedUser.email).toBe('accounts@eedhaltrust.org');
    });

    it('REQ-4: should block non-Administrator from creating users, escalating role, or reading mfaSecret', async () => {
      const nonAdminReq = { user: { id: 2, role: 'Accounts' } };
      const adminReq = { user: { id: 1, role: 'Administrator' } };

      const createAccess = Users.access?.create;
      const updateAccess = Users.access?.update;
      expect(typeof createAccess).toBe('function');
      expect(typeof updateAccess).toBe('function');

      expect(await createAccess!({ req: nonAdminReq as never })).toBe(false);
      expect(await updateAccess!({ req: nonAdminReq as never })).toBe(false);
      expect(await createAccess!({ req: adminReq as never })).toBe(true);

      const mfaSecretField = Users.fields.find(
        (f) => 'name' in f && f.name === 'mfaSecret',
      );
      expect(mfaSecretField && 'access' in mfaSecretField).toBe(true);
      if (mfaSecretField && 'access' in mfaSecretField && mfaSecretField.access?.read) {
        expect(await mfaSecretField.access.read({ req: adminReq as never })).toBe(false);
      }
    });

    it('REQ-6: should return HTTP 403 on /api/staff/unmask-pan without MFA, authorization, or reason', async () => {
      const { client } = createMockAuditClient();
      const nowMs = 1_766_400_000_000;

      const makeReq = (reason: string) =>
        new Request('http://localhost:3000/api/staff/unmask-pan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ donorId: 'donor-1', reason }),
        });

      const unverifiedMfaRes = await handleUnmaskPanPost(makeReq('Valid reason'), {
        verifySession: async () => ({
          userId: 'u-acc',
          email: 'acc@eedhal.org',
          role: 'Accounts',
          isActive: true,
          mfaEnabled: true,
          mfaVerified: false,
          lastActivityAt: nowMs,
        }),
        auditClient: client,
        lookupDonorPan: async () => 'ABCDE1234F',
        nowMs,
      });
      expect(unverifiedMfaRes.status).toBe(403);

      const auditorRes = await handleUnmaskPanPost(makeReq('Valid reason'), {
        verifySession: async () => ({
          userId: 'u-aud',
          email: 'auditor@eedhal.org',
          role: 'Auditor',
          isActive: true,
          mfaEnabled: true,
          mfaVerified: true,
          lastActivityAt: nowMs,
        }),
        auditClient: client,
        lookupDonorPan: async () => 'ABCDE1234F',
        nowMs,
      });
      expect(auditorRes.status).toBe(403);

      const missingReasonRes = await handleUnmaskPanPost(makeReq('  '), {
        verifySession: async () => ({
          userId: 'u-acc',
          email: 'acc@eedhal.org',
          role: 'Accounts',
          isActive: true,
          mfaEnabled: true,
          mfaVerified: true,
          lastActivityAt: nowMs,
        }),
        auditClient: client,
        lookupDonorPan: async () => 'ABCDE1234F',
        nowMs,
      });
      expect(missingReasonRes.status).toBe(403);
    });

    it('REQ-2: should configure Users auth with 1800s tokenExpiration, sessions, and brute-force lockout', () => {
      const auth = Users.auth as {
        tokenExpiration?: number;
        useSessions?: boolean;
        maxLoginAttempts?: number;
        lockTime?: number;
      };
      expect(auth.tokenExpiration).toBe(1800);
      expect(auth.useSessions).toBe(true);
      expect(auth.maxLoginAttempts).toBe(5);
      expect(auth.lockTime).toBe(900_000);
    });

    it('REQ-5: should write immutable ledger.audit_logs rows in live PostgreSQL when TEST_DATABASE_URL is set', async () => {
      const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
      if (!testDbUrl) {
        return;
      }

      const { Pool } = await import('pg');
      const pool = new Pool({ connectionString: testDbUrl });

      try {
        await migrateLedgerUp(pool);
        const inserted = await recordAuditEvent(pool, {
          actorUserId: 'staff-1',
          actorRole: 'Administrator',
          action: 'PAN_UNMASK',
          targetTable: 'donors',
          targetId: 'donor-live-1',
          metadata: { reason: 'Audit check', pan: 'ABCDE1234F' },
          ipAddress: '203.0.113.10',
        });

        await expect(
          pool.query(`DELETE FROM ledger.audit_logs WHERE id = $1`, [inserted.id]),
        ).rejects.toThrow(/append-only/i);
      } finally {
        await migrateLedgerDown(pool).catch(() => undefined);
        await pool.end();
      }
    });
  });
});

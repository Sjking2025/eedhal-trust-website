import { getPayload } from 'payload';
import { Pool } from 'pg';
import type { LedgerQueryClient } from '@/db/ledgerService';
import { assertDatabaseUrlConfigured } from '@/lib/env';
import { isStaffRole } from './rbac';
import {
  AuthGuardError,
  type StaffSessionContext,
} from './sessionGuard';

export type StaffSessionVerifier = (
  request: Request,
) => Promise<StaffSessionContext | null>;

interface PayloadAuthUser {
  id: number | string;
  email?: string;
  role?: unknown;
  isActive?: boolean | null;
  mfaEnabled?: boolean | null;
  lastActivityAt?: string | null;
  updatedAt?: string | null;
}

/**
 * Extracts the first client IP address from reverse-proxy headers if present.
 */
export function extractRequestIp(request: Request): string | undefined {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || undefined;
  }
  return request.headers.get('x-real-ip')?.trim() || undefined;
}

/**
 * Resolves a `StaffSessionContext` from a Next.js Request via an injected verifier or Payload auth.
 */
export async function resolveStaffSessionFromRequest(
  request: Request,
  verifier?: StaffSessionVerifier,
): Promise<StaffSessionContext | null> {
  if (verifier) {
    return verifier(request);
  }

  const { default: config } = await import('@payload-config');
  const payload = await getPayload({ config });
  const authResult = await payload.auth({ headers: request.headers });
  const rawUser = authResult.user as PayloadAuthUser | null | undefined;

  if (!rawUser || !rawUser.email || !isStaffRole(rawUser.role)) {
    return null;
  }

  const lastActivityAt = rawUser.lastActivityAt ?? rawUser.updatedAt;
  if (!lastActivityAt) {
    throw new AuthGuardError('Session activity timestamp missing', 401);
  }

  const mfaEnabled = rawUser.mfaEnabled !== false;
  return {
    userId: String(rawUser.id),
    email: rawUser.email,
    role: rawUser.role,
    isActive: rawUser.isActive !== false,
    mfaEnabled,
    // Payload `beforeLogin` enforces TOTP verification when mfaEnabled is true.
    mfaVerified: mfaEnabled,
    lastActivityAt,
  };
}

/**
 * Creates a `LedgerQueryClient` backed by a PostgreSQL `Pool` for runtime audit logging.
 */
export function createAuditPoolExecutor(): {
  client: LedgerQueryClient;
  close: () => Promise<void>;
} {
  const connectionString = assertDatabaseUrlConfigured();
  const pool = new Pool({ connectionString });
  return {
    client: pool,
    close: () => pool.end(),
  };
}

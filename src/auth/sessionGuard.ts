export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export type StaffSessionRole =
  | 'Administrator'
  | 'Accounts'
  | 'Content'
  | 'Enquiries'
  | 'Auditor';

export interface StaffSessionContext {
  userId: string;
  email: string;
  role: StaffSessionRole;
  isActive: boolean;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  lastActivityAt: Date | number | string;
}

export class AuthGuardError extends Error {
  readonly statusCode: 401 | 403;

  constructor(message: string, statusCode: 401 | 403) {
    super(message);
    this.name = 'AuthGuardError';
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, AuthGuardError.prototype);
  }
}

function parseActivityTimestampMs(lastActivityAt: Date | number | string): number {
  if (lastActivityAt instanceof Date) {
    return lastActivityAt.getTime();
  }
  if (typeof lastActivityAt === 'number') {
    return lastActivityAt;
  }
  if (typeof lastActivityAt === 'string') {
    const trimmed = lastActivityAt.trim();
    if (!trimmed) {
      return Number.NaN;
    }
    return Date.parse(trimmed);
  }
  return Number.NaN;
}

/**
 * Returns true if the last activity timestamp is invalid or older than `idleTimeoutMs` (default 30 min).
 */
export function isSessionIdleExpired(
  lastActivityAt: Date | number | string,
  nowMs = Date.now(),
  idleTimeoutMs = IDLE_TIMEOUT_MS,
): boolean {
  const lastMs = parseActivityTimestampMs(lastActivityAt);
  if (
    !Number.isFinite(lastMs) ||
    !Number.isFinite(nowMs) ||
    !Number.isFinite(idleTimeoutMs) ||
    idleTimeoutMs < 0
  ) {
    return true;
  }

  return nowMs - lastMs > idleTimeoutMs;
}

/**
 * Enforces authenticated, active, MFA-verified, and non-idle staff session invariants.
 */
export function assertStaffSession(
  session: StaffSessionContext | null | undefined,
  nowMs = Date.now(),
): asserts session is StaffSessionContext {
  if (!session) {
    throw new AuthGuardError('Authentication required', 401);
  }
  if (!session.isActive) {
    throw new AuthGuardError('Staff account is inactive', 403);
  }
  if (!session.mfaEnabled || !session.mfaVerified) {
    throw new AuthGuardError('MFA verification is required for staff access', 403);
  }
  if (isSessionIdleExpired(session.lastActivityAt, nowMs)) {
    throw new AuthGuardError('Session expired after 30 minutes of inactivity', 401);
  }
}

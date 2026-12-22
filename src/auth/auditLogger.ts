import { createHash } from 'node:crypto';
import type { LedgerQueryClient } from '@/db/ledgerService';
import type { StaffRole } from './rbac';

export type AuditAction =
  | 'SIGN_IN'
  | 'SIGN_IN_MFA_FAILED'
  | 'ROLE_CHANGE'
  | 'EXPORT'
  | 'SETTINGS_EDIT'
  | 'PAN_UNMASK';

export interface AuditEventInput {
  actorUserId: string;
  actorRole: StaffRole | 'System';
  action: AuditAction;
  targetTable: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  ipSalt?: string;
}

export interface AuditRecordResult {
  id: string;
  actorUserId: string;
  action: AuditAction;
  ipHash: string | null;
}

interface InsertedAuditRow {
  [column: string]: unknown;
  id: string;
}

const STRIPPED_METADATA_KEYS = new Set([
  'rawpan',
  'password',
  'mfasecret',
  'secret',
]);

function assertNonEmptyField(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${fieldName} is required for audit logging`);
  }
  return trimmed;
}

/**
 * Computes a salted SHA-256 hex digest of a client IP address so raw IPs are never stored.
 * Returns `null` when `ipAddress` is omitted or blank.
 */
export function hashIpAddress(ipAddress?: string, salt?: string): string | null {
  if (!ipAddress) {
    return null;
  }
  const normalizedIp = ipAddress.trim();
  if (!normalizedIp) {
    return null;
  }
  const effectiveSalt = salt ?? process.env.AUDIT_IP_SALT ?? '';
  return createHash('sha256')
    .update(`${effectiveSalt}:${normalizedIp}`)
    .digest('hex');
}

/**
 * Masks an Indian PAN string (`ABCDE1234F` -> `ABXXXXXX4F`) after trimming and uppercasing.
 */
export function maskPan(pan: string): string {
  const normalized = pan.trim().toUpperCase();
  if (normalized.length < 4) {
    return 'XXXX';
  }
  return `${normalized.slice(0, 2)}${'X'.repeat(normalized.length - 4)}${normalized.slice(-2)}`;
}

function sanitizeMetadataValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeMetadataValue(item));
  }
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return sanitizeAuditMetadata(value as Record<string, unknown>);
  }
  return value;
}

/**
 * Returns a sanitized copy of audit metadata with sensitive credential/secret fields stripped
 * and any `pan` field masked via `maskPan`.
 */
export function sanitizeAuditMetadata(
  metadata?: Record<string, unknown>,
): Record<string, unknown> {
  if (!metadata) {
    return {};
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (value === undefined) {
      continue;
    }
    const lowerKey = key.toLowerCase();
    if (STRIPPED_METADATA_KEYS.has(lowerKey)) {
      continue;
    }
    if (lowerKey === 'pan') {
      if (typeof value === 'string') {
        sanitized[key] = maskPan(value);
      }
      continue;
    }
    sanitized[key] = sanitizeMetadataValue(value);
  }
  return sanitized;
}

const INSERT_AUDIT_LOG_SQL = `
INSERT INTO ledger.audit_logs (
  actor_user_id,
  actor_role,
  action,
  target_table,
  target_id,
  metadata_json,
  ip_hash
) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
RETURNING id;
`;

/**
 * Persists an immutable audit event row into `ledger.audit_logs` using parameterized SQL.
 */
export async function recordAuditEvent(
  client: LedgerQueryClient,
  input: AuditEventInput,
): Promise<AuditRecordResult> {
  const actorUserId = assertNonEmptyField(input.actorUserId, 'actorUserId');
  const actorRole = assertNonEmptyField(input.actorRole, 'actorRole');
  const targetTable = assertNonEmptyField(input.targetTable, 'targetTable');
  const targetId = assertNonEmptyField(input.targetId, 'targetId');

  const ipHash = hashIpAddress(input.ipAddress, input.ipSalt);
  const sanitizedMetadata = sanitizeAuditMetadata(input.metadata);

  const result = await client.query<InsertedAuditRow>(INSERT_AUDIT_LOG_SQL, [
    actorUserId,
    actorRole,
    input.action,
    targetTable,
    targetId,
    JSON.stringify(sanitizedMetadata),
    ipHash,
  ]);

  const inserted = result.rows[0];
  if (!inserted?.id) {
    throw new Error('Failed to persist audit event into ledger.audit_logs');
  }

  return {
    id: String(inserted.id),
    actorUserId,
    action: input.action,
    ipHash,
  };
}

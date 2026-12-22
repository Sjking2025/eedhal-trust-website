# Design — Issue #4: Configure Payload MFA authentication, 5-role RBAC, and append-only audit log

> **Source artifact** for the Paadhai SDLC pipeline. Architecture, data structures, decisions. Each design choice references the REQ-IDs from `requirements.md` it satisfies.

## Overview

Build a zero-dependency RFC 6238 TOTP module, 30-minute idle session guard, SRS §2.2 5-role RBAC matrix, and immutable `ledger.audit_logs` writer under `src/auth/`, integrate them into Payload CMS `src/collections/Users.ts` (`beforeLogin`, `afterLogin`, `afterChange`, `access`), and expose `POST /api/staff/unmask-pan`.

## Architecture

```text
src/auth/
├── totp.ts                  # Pure node:crypto RFC 6238 TOTP + Base32 + timingSafeEqual (REQ-1)
├── sessionGuard.ts          # 30-min idle timeout & MFA-verified session validator (REQ-2)
├── rbac.ts                  # 5-role SRS §2.2 matrix + hasPermission() + assertPermission() (REQ-3)
├── auditLogger.ts           # Parameterized writer to ledger.audit_logs + SHA-256 IP hash + maskPan (REQ-5)
├── staffSessionAdapter.ts   # Extracts/validates staff session from request headers/Payload for API routes (REQ-2, REQ-6)
└── index.ts                 # Barrel exports (REQ-1..REQ-6)

src/collections/
└── Users.ts                 # Upgraded with role, isActive, mfaEnabled, mfaSecret, lastActivityAt, hooks & RBAC (REQ-1..REQ-4, REQ-7)

src/app/api/staff/unmask-pan/
└── route.ts                 # POST /api/staff/unmask-pan enforcing MFA + RBAC + reason + audit log (REQ-6)
```

## Data Structures / API Contracts

```typescript
// src/auth/rbac.ts — supports REQ-3
export const STAFF_ROLES = [
  'Administrator',
  'Accounts',
  'Content',
  'Enquiries',
  'Auditor',
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export type AuthResource =
  | 'users'
  | 'settings'
  | 'bank_settings'
  | 'ledger'
  | 'ledger_approvals'
  | 'donations'
  | 'receipts'
  | 'tax_exports'
  | 'tour_stops'
  | 'media'
  | 'stories'
  | 'sponsors'
  | 'documents'
  | 'enquiries'
  | 'pan_unmask'
  | 'audit_logs';

export type AuthAction = 'read' | 'create' | 'update' | 'delete' | 'approve' | 'export' | 'unmask';
```

```typescript
// src/auth/auditLogger.ts — supports REQ-5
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
}
```

## Flow

1. **MFA Login (`Users.ts` `beforeLogin`)**: Checks `user.isActive`, reads TOTP code from request payload/header (`x-mfa-totp`), verifies against `user.mfaSecret` with `verifyTotpCode()`, emits `SIGN_IN_MFA_FAILED` audit event on failure, and rejects login (`APIError` HTTP 403) — satisfies REQ-1, REQ-5.
2. **Session & Idle Timeout (`sessionGuard.ts`)**: `assertStaffSession(session, nowMs)` enforces `session.mfaVerified === true`, `session.isActive === true`, and `nowMs - lastActivityMs <= 1_800_000` (30 minutes), throwing `AuthGuardError` (`403` for unverified MFA, `401` for expired/missing session) — satisfies REQ-2.
3. **RBAC & `Users` Access (`rbac.ts`, `Users.ts`)**: `hasPermission(role, resource, action)` drives both Payload `Users` collection/field access and API route checks (`Auditor` read-only, `Content` blocked from ledger/approvals, etc.) — satisfies REQ-3, REQ-4.
4. **Privileged PAN Unmask (`POST /api/staff/unmask-pan`)**: Validates active MFA session (`403` if MFA unverified), `pan_unmask` permission (`403` for `Auditor`/`Content`/`Enquiries`), and `reason.trim().length >= 5` (`403` if missing), writes `PAN_UNMASK` row to `ledger.audit_logs` (masked PAN + reason in `metadata_json`), and returns `{ pan, maskedPan, auditLogged: true }` — satisfies REQ-5, REQ-6.

## Key Design Decisions

### Decision 1: Zero-Dependency `node:crypto` RFC 6238 TOTP
**Chosen:** Implement RFC 6238 TOTP (`HMAC-SHA1`, 30s period, `±1` step tolerance) + Base32 codec using Node built-in `node:crypto` (`createHmac`, `randomBytes`, `timingSafeEqual`).
**Why:** Satisfies REQ-1 with zero external npm dependencies or transitive vulnerability exposure.
**Alternatives rejected:** `otplib` / `speakeasy` (unnecessary dependencies with older maintenance cycles).

### Decision 2: Direct `ledger.audit_logs` Persistence via Parameterized SQL
**Chosen:** Write audit events via `LedgerQueryClient` (`src/db/ledgerService.ts`) into `ledger.audit_logs` (created in Issue #2 with `BEFORE UPDATE OR DELETE` immutability triggers).
**Why:** Satisfies REQ-5 and reuses Issue #2's DB-enforced immutability guarantees without duplicating tables.
**Alternatives rejected:** Payload collection for audit logs (Payload supports updates/deletes and lives in `public` schema).

**ADR Status:** ADR declined (covered by `ADR-001` for `ledger.audit_logs` and `docs/srs.md` §2.2 & §6).

## Security Considerations

### Attack Surfaces
- **MFA Bypass / Brute Force**: High — login without valid TOTP or brute-forcing 6-digit codes.
- **Role Escalation**: Critical — lower-privilege staff mutating `Users.role` or `mfaSecret`.
- **Unlogged PAN Access**: Critical — viewing full donor PAN without `Administrator`/`Accounts` role, MFA, or recorded justification.
- **Audit Log PII Exposure**: High — storing raw client IPs or full PAN strings in `ledger.audit_logs`.

### Mitigations
- `maxLoginAttempts: 5`, `lockTime: 900_000`, constant-time `timingSafeEqual` TOTP check, and `beforeLogin` MFA enforcement (REQ-1, REQ-2).
- `Users` field-level access restricts `role`, `isActive`, `mfaEnabled`, `mfaSecret` updates strictly to `Administrator`; `mfaSecret` read access is `false` via API (REQ-4).
- `POST /api/staff/unmask-pan` rejects missing MFA, unauthorized roles, and missing `reason` with HTTP `403`, and persists `PAN_UNMASK` before responding (REQ-6).
- `auditLogger.ts` hashes IPs via SHA-256 and masks PANs (`ABXXXXXX4F`) inside `metadata_json` (REQ-5).

### Security Checklist
- [x] Constant-time TOTP check (`timingSafeEqual`) + login lockout (REQ-1, REQ-2)
- [x] 5-role RBAC matrix & `Users` field-level `mfaSecret` read hidden (REQ-3, REQ-4)
- [x] Parameterized `ledger.audit_logs` writes with SHA-256 IP hash (REQ-5)
- [x] `POST /api/staff/unmask-pan` enforces MFA + RBAC + reason + audit log (REQ-6)

## Testing Strategy Outline (optional)

- Vitest suite verifies RFC 6238 TOTP generation/skew/constant-time rejection, 30-min idle session expiration, full 5-role × resource RBAC matrix (`Content` vs `ledger_approvals`, `Auditor` read-only across all mutations), `Users` access/hooks, and `POST /api/staff/unmask-pan` HTTP `403` error paths + `200` audit-logged success; live PG `ledger.audit_logs` write gates on `TEST_DATABASE_URL`.

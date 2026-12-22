# Requirements — Issue #4: Configure Payload MFA authentication, 5-role RBAC, and append-only audit log

> **Source artifact** for the Paadhai SDLC pipeline. EARS-format acceptance criteria with stable REQ-IDs that downstream skills (`dev-test`, `dev-implement`, `dev-audit`) reference directly.

## Overview

Implement mandatory TOTP MFA sign-in, 30-minute idle session timeout, the 5-role SRS Section 2.2 RBAC permission matrix (`Administrator`, `Accounts`, `Content`, `Enquiries`, `Auditor`), and append-only audit logging into `ledger.audit_logs`.

## Context

Per `docs/srs.md` (§2.2 User Roles, §3 FR-10, and §6 Security & Compliance) and Milestone `v0.1 — Foundation, Database & Admin Core`, Eethal Trust requires OWASP ASVS Level 2 staff authentication and authorization boundaries so shared accounts are forbidden, financial/PAN actions are audit-logged, and `Auditor` accounts remain strictly read-only.

## Acceptance Criteria

### REQ-1: Mandatory TOTP MFA on Staff Sign-In
The system shall implement RFC 6238 6-digit TOTP MFA (30-second step, `±1` step skew tolerance, constant-time verification) using `node:crypto` and enforce MFA token verification in Payload `Users` `beforeLogin` for MFA-enabled staff accounts, rejecting missing or invalid MFA codes.

### REQ-2: 30-Minute Idle Session Expiration and Lockout
The system shall configure Payload `Users` `auth` with `tokenExpiration: 1800`, `useSessions: true`, `maxLoginAttempts: 5`, and `lockTime: 900000`, and enforce a 30-minute (`1_800_000` ms) inactivity timeout in `assertStaffSession()`, rejecting expired or MFA-unverified sessions with HTTP `401`/`403`.

### REQ-3: 5-Role SRS Section 2.2 RBAC Permission Matrix
The system shall enforce the exact 5-role RBAC permission matrix across `Administrator`, `Accounts`, `Content`, `Enquiries`, and `Auditor`, ensuring:
- `Administrator` has full access across all resources;
- `Accounts` can create/read/export `ledger`, `donations`, `receipts`, `tax_exports`, and `pan_unmask`, and cannot mutate `users` or `tour_stops`;
- `Content` can manage `tour_stops`, `media`, `stories`, `sponsors`, and `documents`, and cannot access `ledger`, `bank_settings`, `donations`, or `users`;
- `Enquiries` can manage `enquiries` only;
- `Auditor` has read-only access to pages, `donations`, `ledger`, `bank_settings`, `tax_exports` (masked), and `audit_logs`, and `0` create/update/delete/unmask permissions.

### REQ-4: Payload `Users` Collection and Field-Level Access Control
The system shall enforce collection-level (`read`, `create`, `update`, `delete`) and field-level (`role`, `isActive`, `mfaEnabled`, `mfaSecret`) RBAC on `src/collections/Users.ts` so non-`Administrator` staff cannot escalate roles, create users, or disable MFA.

### REQ-5: Immutable Append-Only Audit Logging
The system shall write parameterized audit entries to `ledger.audit_logs` for `SIGN_IN`, `SIGN_IN_MFA_FAILED`, `ROLE_CHANGE`, `EXPORT`, `SETTINGS_EDIT`, and `PAN_UNMASK`, hashing client IP addresses with SHA-256 and never storing raw PAN strings in `metadata_json`.

### REQ-6: Protected PAN Unmask Endpoint (`POST /api/staff/unmask-pan`)
When a client calls `POST /api/staff/unmask-pan`, the system shall require an active MFA-verified session, `pan_unmask` permission (`Administrator` or `Accounts`), and a non-empty `reason` (`>= 5` characters), returning HTTP `403` when MFA is unverified, role is unauthorized (`Auditor`, `Content`, `Enquiries`), or reason is missing, and writing a `PAN_UNMASK` row to `ledger.audit_logs` before returning.

### REQ-7: Automated Payload Auth & Role Change Audit Hooks
When a staff user signs in (`afterLogin`) or a user's `role` / `isActive` / `mfaEnabled` changes (`afterChange`), Payload `Users` hooks shall emit `SIGN_IN` and `ROLE_CHANGE` events to the audit logger.

### REQ-8: Build and Test Independence
The system shall execute `npx tsc --noEmit`, `{config.stack.lint_cmd}`, `{config.stack.build_cmd}`, and `{config.stack.test_cmd}` cleanly without requiring a live PostgreSQL server (`TEST_DATABASE_URL`-gated live `ledger.audit_logs` test).

## Definitions

- **TOTP**: Time-based One-Time Password per RFC 6238 (HMAC-SHA1, 6 digits, 30-second interval).
- **Idle timeout**: Maximum elapsed time (`30` minutes = `1_800_000` ms) since `lastActivityAt` before re-authentication is required.
- **PAN Unmasking**: Privileged staff operation exposing full `AAAAA9999A` PAN only after RBAC verification and mandatory audit reason logging.

## Assumptions

- `ledger.audit_logs` table and its `BEFORE UPDATE OR DELETE` immutability trigger exist from Issue #2.
- Dual-control approval workflow for bank/ledger edits builds on this RBAC layer in v0.3/v0.4.

## Non-Functional Requirements (optional)

- **Security**: Constant-time comparison (`crypto.timingSafeEqual`) for TOTP verification; no MFA secrets (`mfaSecret`) returned in REST/GraphQL API responses (`access.read` restricted).
- **Compliance**: 8-year append-only audit log compatibility matching SRS §6 and OWASP ASVS L2.

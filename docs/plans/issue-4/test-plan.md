## Test Plan — Issue #4: Configure Payload MFA authentication, 5-role RBAC, and append-only audit log

### Test Framework: Vitest (`vitest@^4.1.12`)

### Trace Anchor
Each test cites the REQ-ID it verifies. REQ coverage:
- REQ-1: 2
- REQ-2: 2
- REQ-3: 2
- REQ-4: 1
- REQ-5: 2
- REQ-6: 1
- REQ-7: 1
- REQ-8: 1

### Test Cases

#### Happy Path
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 1 | REQ-1 | unit | RFC 6238 TOTP generates 6-digit code and verifies current and `±1` window step | Secret + timestamp | `verifyTotpCode` returns `true` for step `0` and `±1` |
| 2 | REQ-3 | unit | `Content` role permits `tour_stops`/`media`/`stories` edits and denies `ledger_approvals`/`users` | `role = 'Content'` | `hasPermission('Content', 'tour_stops', 'update') === true`, `hasPermission('Content', 'ledger_approvals', 'approve') === false` |
| 3 | REQ-6 | integration | `POST /api/staff/unmask-pan` succeeds (`200`) for MFA-verified `Accounts` user with reason and logs `PAN_UNMASK` | Active MFA `Accounts` session + `reason: 'Form 114 verification'` | HTTP `200`, `audit_logs` `INSERT` executed with masked PAN & SHA-256 IP hash |
| 4 | REQ-7 | integration | `Users` `afterLogin` and `afterChange` hooks emit `SIGN_IN` and `ROLE_CHANGE` audit events | Mock Payload hook invocation | `recordAuditEvent` writes `SIGN_IN` and `ROLE_CHANGE` rows |

#### Edge Cases
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 5 | REQ-3 | unit | `Auditor` role can read `ledger`, `donations`, `bank_settings`, `tax_exports`, `audit_logs`, and has `0` mutation permissions | `role = 'Auditor'` across all resources & `create/update/delete/approve/unmask` | All read checks return `true`; all write/unmask checks return `false` |
| 6 | REQ-2 | unit | Session within `30` min (`1_799_000` ms) succeeds; session at `> 30` min (`1_800_001` ms) expires | `lastActivityAt` at `1_799_000` ms vs `1_800_001` ms | Passes at `< 30m`, throws `AuthGuardError` (`401`) at `> 30m` |
| 7 | REQ-8 | unit | Suite passes cleanly when `TEST_DATABASE_URL` is unset | Unset `TEST_DATABASE_URL` | Unit tests pass; live PG `audit_logs` test gates cleanly |

#### Error / Failure Cases
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 8 | REQ-1 | unit | `Users` `beforeLogin` rejects missing or invalid TOTP code for MFA-enabled user | Invalid TOTP `'000000'` or empty code | Throws error / rejects login and records `SIGN_IN_MFA_FAILED` |
| 9 | REQ-4 | unit | `Users` collection & field access rejects non-`Administrator` creating users, mutating `role`, or reading `mfaSecret` | `req.user.role = 'Accounts'` or `'Content'` | `access.create` / `role.access.update` / `mfaSecret.access.read` return `false` |
| 10 | REQ-6 | integration | `POST /api/staff/unmask-pan` returns HTTP `403` when MFA unverified, role unauthorized (`Auditor`), or `reason` missing | Unverified MFA / `Auditor` / `reason: ''` | HTTP `403` and `0` PAN disclosures |
| 11 | REQ-2 | unit | `Users` auth enforces `tokenExpiration: 1800`, `useSessions: true`, `maxLoginAttempts: 5`, `lockTime: 900000` | Inspect `Users.auth` config | Exact timeout and lockout settings configured |
| 12 | REQ-5 | integration | Live PG `ledger.audit_logs` insert & immutability trigger verification *(runs when `TEST_DATABASE_URL` is set)* | `recordAuditEvent` + `DELETE` attempt | Row inserted with SHA-256 `ip_hash`; `DELETE` rejected by trigger |

### Coverage Target
- New code: 80% line coverage
- Critical paths (`totp.ts`, `sessionGuard.ts`, `rbac.ts`, `auditLogger.ts`, `unmask-pan/route.ts`): 100% branch coverage
- All REQ-IDs from `requirements.md` addressed

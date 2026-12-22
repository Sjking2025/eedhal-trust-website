---
issue: 4
title: Configure Payload MFA authentication, 5-role RBAC, and append-only audit log
total_groups: 5
---

# Tasks — Issue #4: Configure Payload MFA authentication, 5-role RBAC, and append-only audit log

> **Source artifact** for the Paadhai SDLC pipeline. Atomic, ordered tasks grouped for execution. Each group declares `parallel: true|false`. `dev-implement` reads this file and auto-routes parallel-flagged groups to `dev-parallel`.

## Overview

Implement RFC 6238 TOTP MFA (`node:crypto`), 30-minute idle session guard, SRS §2.2 5-role RBAC matrix, immutable `ledger.audit_logs` writer, Payload `Users` hardening, and `POST /api/staff/unmask-pan` across 5 groups (Groups 1 and 2 parallelized).

## Task Groups

### Group 1: TOTP MFA & 30-Minute Idle Session Guard

**parallel: true**
**depends_on: none**

#### Task 1.1: Implement RFC 6238 TOTP MFA module in `src/auth/totp.ts`
- [x] Create `src/auth/totp.ts` exporting `generateTotpSecret()`, `generateTotpCode(secret, timeMs?)`, `verifyTotpCode(secret, code, options?)` (30s period, `±1` step skew, `crypto.timingSafeEqual`), and `buildOtpAuthUri(...)`
- **Reference:** REQ-1, Design Decision 1
- **Files:** `src/auth/totp.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

#### Task 1.2: Implement 30-minute idle session validator in `src/auth/sessionGuard.ts`
- [x] Create `src/auth/sessionGuard.ts` exporting `IDLE_TIMEOUT_MS` (`30 * 60 * 1000`), `StaffSessionContext`, `AuthGuardError`, `isSessionIdleExpired(lastActivityAt, nowMs?)`, and `assertStaffSession(session, nowMs?)`
- **Reference:** REQ-2
- **Files:** `src/auth/sessionGuard.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

---

### Group 2: 5-Role RBAC Matrix & Append-Only Audit Logger

**parallel: true**
**depends_on: none**

#### Task 2.1: Implement SRS §2.2 5-role RBAC matrix in `src/auth/rbac.ts`
- [x] Create `src/auth/rbac.ts` exporting `STAFF_ROLES` (`Administrator`, `Accounts`, `Content`, `Enquiries`, `Auditor`), `AuthResource`, `AuthAction`, `PERMISSION_MATRIX`, `isStaffRole()`, `hasPermission(role, resource, action)`, and `assertPermission(role, resource, action)`
- **Reference:** REQ-3
- **Files:** `src/auth/rbac.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

#### Task 2.2: Implement immutable `ledger.audit_logs` writer in `src/auth/auditLogger.ts`
- [x] Create `src/auth/auditLogger.ts` exporting `AuditAction`, `AuditEventInput`, `hashIpAddress(ip, salt?)`, `maskPan(pan)`, and `recordAuditEvent(client, event)` inserting parameterized rows into `ledger.audit_logs`
- **Reference:** REQ-5, Design Decision 2
- **Files:** `src/auth/auditLogger.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

---

### Group 3: Auth Barrel, Payload `Users` Collection & Types

**parallel: false**
**depends_on: Group 1, Group 2**

#### Task 3.1: Create `src/auth/index.ts` barrel exports
- [x] Create `src/auth/index.ts` re-exporting TOTP, session guard, RBAC, and audit logger APIs
- **Reference:** REQ-1, REQ-2, REQ-3, REQ-5
- **Files:** `src/auth/index.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

#### Task 3.2: Harden `src/collections/Users.ts` and update `src/payload-types.ts`
- [x] Upgrade `src/collections/Users.ts` with `role` (`STAFF_ROLES`, required), `isActive`, `mfaEnabled`, `mfaSecret` (hidden & `read: () => false`), `lastActivityAt`
- [x] Configure `auth: { tokenExpiration: 1800, useSessions: true, maxLoginAttempts: 5, lockTime: 900000 }`, collection/field RBAC `access` (`Administrator` only for user/role management), `beforeLogin` MFA check, and `afterLogin` / `afterChange` audit hooks
- [x] Update `User` interface in `src/payload-types.ts` to match new fields
- **Reference:** REQ-1, REQ-2, REQ-3, REQ-4, REQ-7
- **Files:** `src/collections/Users.ts`, `src/payload-types.ts`
- **Verification:** `npx tsc --noEmit` and `npx eslint src/collections/Users.ts` exit `0`
- **Status:** done

---

### Group 4: Staff Session Route Adapter & Protected PAN Unmask Endpoint

**parallel: false**
**depends_on: Group 3**

#### Task 4.1: Implement `src/auth/staffSessionAdapter.ts` request session resolver
- [x] Create `src/auth/staffSessionAdapter.ts` exporting `resolveStaffSessionFromRequest(req, verifier?)` and `createAuditPoolExecutor()` (lazy `pg.Pool` wrapper using `DATABASE_URL` when available)
- **Reference:** REQ-2, REQ-5, REQ-6
- **Files:** `src/auth/staffSessionAdapter.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

#### Task 4.2: Implement `POST /api/staff/unmask-pan` route handler in `src/app/api/staff/unmask-pan/route.ts`
- [x] Create `src/app/api/staff/unmask-pan/route.ts` exporting `handleUnmaskPanPost(request, deps)` and `POST(request)` enforcing active MFA session, `pan_unmask` permission, non-empty `reason` (`>= 5` chars), HTTP `403` on violations, and `PAN_UNMASK` audit logging before returning
- **Reference:** REQ-2, REQ-3, REQ-5, REQ-6
- **Files:** `src/app/api/staff/unmask-pan/route.ts`, `src/auth/unmaskPanHandler.ts`
- **Verification:** `npx tsc --noEmit` and `{config.stack.build_cmd}` exit `0`
- **Status:** done

---

### Group 5: Full Verification & Conditional Live Audit Log Check

**parallel: false**
**depends_on: Group 4**

#### Task 5.1: Run full typecheck, lint, build, and test suite
- [x] Run `npx tsc --noEmit`
- [x] Run `{config.stack.lint_cmd}`
- [x] Run `{config.stack.build_cmd}`
- [x] Run `{config.stack.test_cmd}` and confirm all unit/integration tests pass
- **Reference:** REQ-8
- **Files:** none (verification only)
- **Verification:** All four commands exit `0` with zero errors (`vitest run`: 6 files, 49 tests passed)
- **Status:** done

#### Task 5.2: Run conditional live PG `ledger.audit_logs` write check (when `TEST_DATABASE_URL` available)
- [x] Execute live `audit_logs` insert & immutability check if `TEST_DATABASE_URL` is configured, or document clean gated skip when unset (`TEST_DATABASE_URL` unset in this environment; unit/mocked audit tests pass cleanly)
- **Reference:** REQ-5, REQ-8
- **Files:** none (verification only)
- **Verification:** Captured test output confirming live PG check or gated skip with all unit tests passing
- **Status:** done

---

## Dependencies

```text
Group 1 (TOTP & Idle Session Guard, parallel: true)  ──┐
                                                       ├──→ Group 3 (Auth Barrel & Users.ts, parallel: false)
Group 2 (5-Role RBAC & Audit Logger, parallel: true) ──┘           ↓
                                                            Group 4 (Session Adapter & /api/staff/unmask-pan, parallel: false)
                                                                   ↓
                                                            Group 5 (Full Verification & PG Audit Check, parallel: false)
```

## Definition of Done

- [x] All tasks marked `Status: done`
- [x] `{config.stack.build_cmd}` — zero errors
- [x] `{config.stack.lint_cmd}` — zero errors
- [x] `{config.stack.test_cmd}` — all pass
- [x] All REQ-IDs (`REQ-1`..`REQ-8`) from `docs/plans/issue-4/requirements.md` addressed

## Deviations

- **Task 4.2 (`src/auth/unmaskPanHandler.ts`)**: Placed `handleUnmaskPanPost` in `src/auth/unmaskPanHandler.ts` (re-exported via `src/auth/index.ts`) and kept `src/app/api/staff/unmask-pan/route.ts` exporting only `dynamic` and `POST`, as Next.js 16 App Router forbids non-HTTP-handler exports in `route.ts`.

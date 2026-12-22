# Requirements — Issue #2: Configure PostgreSQL schema, Drizzle isolation, and integer-paise ledger tables

> **Source artifact** for the Paadhai SDLC pipeline. EARS-format acceptance criteria with stable REQ-IDs that downstream skills (`dev-test`, `dev-implement`, `dev-audit`) reference directly.

## Overview

Configure Managed PostgreSQL via `@payloadcms/db-postgres` with explicit Drizzle migrations (`push: false`) and an isolated `ledger` PostgreSQL schema containing integer-paise financial tables, Pre-ARN pool storage, and append-only immutability triggers.

## Context

Per `docs/srs.md` (§3 FR-3, FR-4, and §4) and Milestone `v0.1 — Foundation, Database & Admin Core`, Eethal Trust requires ACID-compliant double-entry accounting without floating-point rounding drift and strict separation between CMS collections (`public` schema) and financial/audit records (`ledger` schema). Issue #2 establishes the isolated schema, migrations, and database immutability guards required by v0.3 donations/Pre-ARNs and v0.4 ledger allocation.

## Acceptance Criteria

### REQ-1: Isolated `ledger` Schema and Payload Coexistence
The system shall configure `@payloadcms/db-postgres` with `push: false`, explicit `migrationDir`, `prodMigrations`, and `beforeSchemaInit` so the custom `ledger` schema tables (`ledger_accounts`, `ledger_entries`, `pre_arn_pool`, `audit_logs`) coexist with Payload CMS `public` tables without auto-push collisions.

### REQ-2: Integer-Paise and ISO Currency Storage
The system shall store all monetary amounts as PostgreSQL `BIGINT` (`bigint({ mode: 'bigint' })` in Drizzle) paired with `currency VARCHAR(3) NOT NULL DEFAULT 'INR'` and `CHECK (amount_paise > 0)` constraints, with zero floating-point (`REAL`, `DOUBLE PRECISION`, `FLOAT`) or `NUMERIC` monetary columns.

### REQ-3: Precision Above 10 Crore INR
When storing and retrieving monetary amounts exceeding `₹10,00,00,000` (`> 1,000,000,000` paise, including values beyond `Number.MAX_SAFE_INTEGER`), the system shall preserve exact `bigint` integer paise without precision loss.

### REQ-4: FCRA Fund Domain Isolation
The system shall enforce `fund_domain` (`'DOMESTIC' | 'FCRA'`, `CHECK (fund_domain IN ('DOMESTIC', 'FCRA'))`) on `ledger_accounts` and `ledger_entries`, and shall NOT permit a single journal entry pair to debit and credit accounts across different `fund_domain` or `currency` values.

### REQ-5: Append-Only Immutability Triggers
When any caller attempts a SQL `UPDATE` or `DELETE` on `ledger.ledger_entries` or `ledger.audit_logs`, the PostgreSQL trigger `ledger.prevent_immutable_mutation()` shall reject the operation at the database level.

### REQ-6: Pre-ARN Pool and Audit Log Tables
The system shall define `ledger.pre_arn_pool` (`pre_arn` unique, `financial_year`, `status` in `'AVAILABLE' | 'ALLOCATED' | 'CANCELLED'`, `allocated_donation_id`, `allocated_at`, `batch_ref`, `created_at`) and `ledger.audit_logs` (`actor_user_id`, `actor_role`, `action`, `target_table`, `target_id`, `metadata_json`, `ip_hash`, `created_at`) with appropriate constraints and indexes.

### REQ-7: Reversible Up/Down Migrations and Balanced Journal Posting
The system shall provide reversible `up` and `down` migrations for the `ledger` schema, tables, constraints, indexes, and triggers, and provide a transactional `postBalancedJournalPair()` helper that inserts matching `DEBIT` and `CREDIT` rows for the same `journal_id` and `amount_paise`.

### REQ-8: Build and Test Independence
The system shall execute `npx tsc --noEmit`, `{config.stack.lint_cmd}`, `{config.stack.build_cmd}`, and `{config.stack.test_cmd}` with exit code `0` even when `TEST_DATABASE_URL` is unset, while executing live PostgreSQL migration, precision, and immutability trigger tests whenever `TEST_DATABASE_URL` is provided.

## Definitions

- **Paise**: Integer monetary unit where `1 INR = 100 paise` (`100_000_000_000n` paise = `₹100 crore`).
- **`beforeSchemaInit`**: `@payloadcms/db-postgres` hook invoked before Drizzle schema finalization, allowing custom Drizzle tables to coexist in `adapter.schema` while `push: false` disables implicit schema mutation.
- **Immutability trigger**: PostgreSQL `BEFORE UPDATE OR DELETE FOR EACH ROW` trigger raising an exception (`ERRCODE = '45000'`) to enforce append-only financial and audit history.

## Assumptions

- PostgreSQL 15+ is used in local development and production (`Managed PostgreSQL` in Mumbai/Hyderabad).
- Full Payload RBAC (`5` roles), MFA, and application-level audit middleware are scoped to Issue #4; Issue #2 creates the underlying `ledger.audit_logs` table and DB immutability trigger.
- FIFO allocation queries and `/accounts` UI are scoped to v0.4; Issue #2 provides the balanced double-entry foundation.

## Non-Functional Requirements (optional)

- **Security**: All SQL queries and helpers use parameterized Drizzle/`pg` bindings; database errors do not leak `DATABASE_URL` credentials.
- **Integrity**: Double-entry balance and `amount_paise > 0` are enforced both in TypeScript domain guards and PostgreSQL `CHECK` constraints.

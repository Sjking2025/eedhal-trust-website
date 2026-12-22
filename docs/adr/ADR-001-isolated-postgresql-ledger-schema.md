# ADR-001: Isolated PostgreSQL Ledger Schema, Integer-Paise Storage, and Immutability Triggers

**Status:** Accepted
**Date:** 2026-12-22
**Issue:** #2

## Context

Eethal Trust requires ACID-compliant double-entry accounting (SRS §3 FR-4, `LED-01`–`LED-11`) and statutory Pre-ARN / 8-year audit logging alongside Payload CMS v3 collections. Relying on Payload CMS dev `push: true` or floating-point numbers risks schema drift, destructive auto-migrations, rounding errors, and SQL-level mutation of posted financial history.

## Decision

Isolate `ledger_accounts`, `ledger_entries`, `pre_arn_pool`, and `audit_logs` in a dedicated PostgreSQL `ledger` schema managed via explicit Drizzle/Payload migrations (`push: false`), registered via `@payloadcms/db-postgres` `beforeSchemaInit`, using `BIGINT` (`bigint({ mode: 'bigint' })`) integer paise + `currency` + `fund_domain`, and `BEFORE UPDATE OR DELETE` PL/pgSQL triggers (`ledger.prevent_immutable_mutation()`).

## Alternatives Considered

### Option 1: Store ledger records as Payload CMS collections in `public`
**Description:** Model accounts and ledger entries as standard Payload collections.
**Pros:** Built-in Admin UI and REST endpoints out of the box.
**Cons:** Payload collections allow updates/deletes and `push: true` dev syncs, conflicting with append-only financial immutability and exact `BIGINT` double-entry constraints.

### Option 2: Numeric/Decimal columns with application-only immutability checks
**Description:** Use `NUMERIC` or JS `number` and enforce append-only rules only in API handlers.
**Pros:** Simpler JS serialization.
**Cons:** JS `number` loses precision beyond `2^53 - 1`, and application-only checks can be bypassed by direct SQL or migration bugs.

### Option 3 (chosen): Dedicated `ledger` schema + `push: false` + `BIGINT` + DB triggers
**Description:** Keep CMS collections in `public`, register isolated `ledger` tables via `beforeSchemaInit` with explicit `up`/`down` migrations, store integer paise in `BIGINT` (`bigint` mode), and enforce immutability with PostgreSQL triggers.
**Pros:** Exact paisa arithmetic above `10^9` paise, zero auto-push drift, DB-guaranteed append-only auditability, and clean `DOMESTIC`/`FCRA` separation.
**Cons:** Requires explicit migration files and `bigint` serialization handling at API boundaries.

## Rationale

Statutory Indian tax compliance (Form 113/114), FIFO rupee-by-rupee tracking, and FCRA isolation demand database-enforced invariants that cannot be weakened by CMS schema syncs or floating-point arithmetic.

## Consequences

**Positive:** Exact rupee-to-paisa reconciliation, tamper-resistant ledger/audit rows, zero CMS/ledger migration collisions.
**Negative / Trade-offs:** Developers must author explicit migrations (`push: false`) and convert `bigint` paise explicitly when serializing JSON.
**Risks:** Trigger rejections require reversing-entry workflows for legitimate corrections (mitigated via `reverses_entry_id` and v0.3/v0.4 reversal services).

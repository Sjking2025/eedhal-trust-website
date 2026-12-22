---
issue: 2
title: Configure PostgreSQL schema, Drizzle isolation, and integer-paise ledger tables
total_groups: 5
---

# Tasks — Issue #2: Configure PostgreSQL schema, Drizzle isolation, and integer-paise ledger tables

> **Source artifact** for the Paadhai SDLC pipeline. Atomic, ordered tasks grouped for execution. Each group declares `parallel: true|false`. `dev-implement` reads this file and auto-routes parallel-flagged groups to `dev-parallel`.

## Overview

Implement the isolated PostgreSQL `ledger` schema, Drizzle `beforeSchemaInit` + `push: false` configuration, integer-paise (`bigint`) domain layer, reversible up/down migrations, and immutability triggers across 5 dependency-ordered groups (with Groups 2 and 3 parallelized).

## Task Groups

### Group 1: Dependencies and Environment Documentation

**parallel: false**
**depends_on: none**

#### Task 1.1: Install direct `drizzle-orm`, `pg`, and `@types/pg` dependencies
- [x] Add `"drizzle-orm": "0.45.2"` and `"pg": "^8.20.0"` to `dependencies` and `"@types/pg": "^8.20.0"` to `devDependencies` in `package.json`
- [x] Run `npm install` and verify `package-lock.json` resolves cleanly with zero peer dependency conflicts
- **Reference:** REQ-1, REQ-2, Design Decision 1
- **Files:** `package.json`, `package-lock.json`
- **Verification:** `npm install` exits `0` and `node -e "import('drizzle-orm/pg-core').then(()=>console.log('drizzle_ok'))"` exits `0`
- **Status:** done

#### Task 1.2: Document optional `TEST_DATABASE_URL` in `.env.example`
- [x] Append commented `TEST_DATABASE_URL` documentation to `.env.example` for running live PostgreSQL migration and immutability trigger tests without polluting dev/prod databases
- **Reference:** REQ-8
- **Files:** `.env.example`
- **Verification:** `node -e "const fs=require('fs'); if(!fs.readFileSync('.env.example','utf8').includes('TEST_DATABASE_URL')) process.exit(1)"` exits `0`
- **Status:** done

---

### Group 2: Drizzle Schema & Domain Types

**parallel: true**
**depends_on: Group 1**

#### Task 2.1: Define `ledger` schema Drizzle tables in `src/db/ledgerSchema.ts`
- [x] Create `src/db/ledgerSchema.ts` defining `ledgerSchema = pgSchema('ledger')` and tables `ledgerAccounts` (`ledger_accounts`), `ledgerEntries` (`ledger_entries`), `preArnPool` (`pre_arn_pool`), and `auditLogs` (`audit_logs`)
- [x] Use `bigint({ mode: 'bigint' })` for `amount_paise` with `check('chk_ledger_entries_positive_paise', sql`amount_paise > 0`)`, `currency` (`varchar(3)`), `fund_domain` checks, and `registerLedgerSchema` hook compatible with `PostgresSchemaHook`
- **Reference:** REQ-1, REQ-2, REQ-3, REQ-4, REQ-6, Design Decision 2, Design Decision 3
- **Files:** `src/db/ledgerSchema.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

#### Task 2.2: Define integer-paise domain types & invariants in `src/db/ledgerTypes.ts`
- [x] Create `src/db/ledgerTypes.ts` exporting `FundDomain`, `AccountKind`, `EntrySide`, `PreArnStatus`, `BalancedJournalPairInput`, `PostedJournalPair`, `LedgerValidationError`, `assertPositivePaise(value)`, and `assertIsoCurrency(code)`
- **Reference:** REQ-2, REQ-3, REQ-4, REQ-7
- **Files:** `src/db/ledgerTypes.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

---

### Group 3: PostgreSQL DDL, Immutability Triggers & Migration Runner

**parallel: true**
**depends_on: Group 1**

#### Task 3.1: Author deterministic SQL DDL and immutability triggers in `src/db/ledgerSql.ts`
- [x] Create `src/db/ledgerSql.ts` exporting `UP_LEDGER_STATEMENTS` and `DOWN_LEDGER_STATEMENTS` covering `CREATE SCHEMA IF NOT EXISTS ledger`, all 4 tables, `CHECK` constraints (`amount_paise > 0`, valid enums, 3-char uppercase currency), indexes, `ledger.prevent_immutable_mutation()` PL/pgSQL function, and `BEFORE UPDATE OR DELETE` triggers on `ledger.ledger_entries` and `ledger.audit_logs`
- **Reference:** REQ-1, REQ-2, REQ-4, REQ-5, REQ-6, Design Decision 3
- **Files:** `src/db/ledgerSql.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

#### Task 3.2: Create idempotent SQL migration executor in `src/db/migrateLedger.ts`
- [x] Create `src/db/migrateLedger.ts` exporting `runSqlStatements(executor, statements)`, `migrateLedgerUp(executor)`, and `migrateLedgerDown(executor)` accepting a minimal parameterized `SqlExecutor` interface compatible with `pg` `Pool`/`PoolClient` and Payload `db.execute`
- **Reference:** REQ-7
- **Files:** `src/db/migrateLedger.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

---

### Group 4: Ledger Service, Payload Migration & Adapter Wiring

**parallel: false**
**depends_on: Group 2, Group 3**

#### Task 4.1: Implement `postBalancedJournalPair` service in `src/db/ledgerService.ts`
- [x] Create `src/db/ledgerService.ts` validating `debitAccountId !== creditAccountId`, `assertPositivePaise(amountPaise)`, `assertIsoCurrency(currency)`, and matching `fundDomain` + `currency` across debit/credit accounts before inserting the balanced `DEBIT`/`CREDIT` pair inside a transaction
- **Reference:** REQ-2, REQ-3, REQ-4, REQ-7
- **Files:** `src/db/ledgerService.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** done

#### Task 4.2: Create Payload migration and wire `postgresAdapter` in `src/payload.config.ts`
- [x] Create `src/migrations/20261222_000001_ledger_isolation.ts` (`up` / `down` using `MigrateUpArgs` / `MigrateDownArgs` and `sql.raw` / `migrateLedgerUp` & `migrateLedgerDown`) and `src/migrations/index.ts`
- [x] Update `src/payload.config.ts` `postgresAdapter` with `push: false`, `migrationDir: path.resolve(dirname, 'migrations')`, `prodMigrations: migrations`, and `beforeSchemaInit: [registerLedgerSchema]`
- **Reference:** REQ-1, REQ-7, Design Decision 2
- **Files:** `src/migrations/20261222_000001_ledger_isolation.ts`, `src/migrations/index.ts`, `src/payload.config.ts`
- **Verification:** `npx tsc --noEmit` and `{config.stack.build_cmd}` exit `0`
- **Status:** done

---

### Group 5: Full Verification & Live PostgreSQL Integration Check

**parallel: false**
**depends_on: Group 4**

#### Task 5.1: Run full typecheck, lint, build, and test suite
- [x] Run `npx tsc --noEmit`
- [x] Run `{config.stack.lint_cmd}`
- [x] Run `{config.stack.build_cmd}` without `DATABASE_URL` set
- [x] Run `{config.stack.test_cmd}` and confirm all unit tests pass
- **Reference:** REQ-8
- **Files:** none (verification only)
- **Verification:** All four commands exit `0` with zero errors
- **Status:** done

#### Task 5.2: Run live PostgreSQL up/down, precision, and immutability trigger verification (when `TEST_DATABASE_URL` available)
- [x] Execute live PG integration test if `TEST_DATABASE_URL` is configured (or document environment status if credentials are not provisioned), verifying `up` -> balanced `> 10^9` paise insert -> `UPDATE`/`DELETE` trigger rejection -> `down`
- **Reference:** REQ-3, REQ-5, REQ-7, REQ-8
- **Files:** none (verification only)
- **Verification:** Captured test runner output confirming either live PG pass or gated skip with unit coverage passing
- **Status:** done

---

## Dependencies

```text
Group 1 (Dependencies & .env.example, parallel: false)
   ├──→ Group 2 (Drizzle Schema & Domain Types, parallel: true)
   └──→ Group 3 (DDL, Triggers & Migration Runner, parallel: true)
           ↓
        Group 4 (Ledger Service, Migration & Payload Wiring, parallel: false)
           ↓
        Group 5 (Full Verification & PG Integration Check, parallel: false)
```

## Definition of Done

- [x] All tasks marked `Status: done`
- [x] `{config.stack.build_cmd}` — zero errors
- [x] `{config.stack.lint_cmd}` — zero errors
- [x] `{config.stack.test_cmd}` — all pass
- [x] All REQ-IDs (`REQ-1`..`REQ-8`) from `docs/plans/issue-2/requirements.md` addressed

## Deviations

- **`vitest.config.ts` (`testTimeout: 15000`)**: Increased Vitest default test timeout from `5000` ms to `15000` ms because cold-importing Payload CMS modules (`@payload-config` + `@payloadcms/next/routes`) in `tests/routes.test.tsx` exceeded `5000` ms under parallel test execution.
- **Task 5.2 (Live PostgreSQL integration test)**: `TEST_DATABASE_URL` was not set in the local environment (`TEST_DATABASE_URL_SET=False`), so the live PG trigger/migration block in `tests/ledger.test.ts` gated cleanly per `REQ-8` while all unit/mocked integration assertions and all 25 total tests passed.

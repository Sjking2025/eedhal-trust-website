# Design — Issue #2: Configure PostgreSQL schema, Drizzle isolation, and integer-paise ledger tables

> **Source artifact** for the Paadhai SDLC pipeline. Architecture, data structures, decisions. Each design choice references the REQ-IDs from `requirements.md` it satisfies.

## Overview

Isolate all financial, Pre-ARN, and audit tables into a dedicated PostgreSQL `ledger` schema managed by explicit Drizzle/Payload migrations (`push: false`), registered via `beforeSchemaInit`, using `BIGINT` (`bigint({ mode: 'bigint' })`) integer paise and `BEFORE UPDATE OR DELETE` immutability triggers.

## Architecture

```text
src/
├── payload.config.ts               # postgresAdapter({ push: false, beforeSchemaInit, migrationDir, prodMigrations })
├── db/
│   ├── ledgerSchema.ts             # Drizzle pgSchema('ledger') tables: ledgerAccounts, ledgerEntries, preArnPool, auditLogs
│   ├── ledgerTypes.ts              # Domain types, paise/currency validators, balance invariants
│   ├── ledgerSql.ts                # Deterministic PostgreSQL DDL (schema, tables, checks, indexes, immutability triggers)
│   ├── migrateLedger.ts            # Standalone/testable up() and down() SQL executor using pg Pool/Client
│   └── ledgerService.ts            # Transactional postBalancedJournalPair() & ledger query helpers
└── migrations/
    ├── index.ts                    # Exported migrations array for prodMigrations
    └── 20261222_000001_ledger_isolation.ts  # Payload MigrateUpArgs / MigrateDownArgs migration
```

## Data Structures / API Contracts

```typescript
// src/db/ledgerTypes.ts — supports REQ-2, REQ-3, REQ-4, REQ-7
export type FundDomain = 'DOMESTIC' | 'FCRA';
export type AccountKind = 'ASSET' | 'FUND' | 'EXPENSE' | 'LIABILITY';
export type EntrySide = 'DEBIT' | 'CREDIT';
export type PreArnStatus = 'AVAILABLE' | 'ALLOCATED' | 'CANCELLED';

export interface BalancedJournalPairInput {
  journalId?: string;
  debitAccountId: string;
  creditAccountId: string;
  amountPaise: bigint;
  currency: string;
  fundDomain: FundDomain;
  referenceType: string;
  referenceId: string;
  narration: string;
  createdBy: string;
}

export interface PostedJournalPair {
  journalId: string;
  debitEntryId: string;
  creditEntryId: string;
  amountPaise: bigint;
  currency: string;
  fundDomain: FundDomain;
}
```

### PostgreSQL `ledger` Schema Tables (`REQ-1`–`REQ-6`)

1. **`ledger.ledger_accounts`**: `id` (`UUID PK`), `code` (`VARCHAR(64) UNIQUE`), `name` (`VARCHAR(160)`), `account_kind` (`ASSET | FUND | EXPENSE | LIABILITY`), `fund_domain` (`DOMESTIC | FCRA`), `currency` (`VARCHAR(3) DEFAULT 'INR'`), `is_active` (`BOOLEAN DEFAULT true`), `created_at` (`TIMESTAMPTZ DEFAULT now()`).
2. **`ledger.ledger_entries`**: `id` (`UUID PK`), `journal_id` (`UUID NOT NULL`), `account_id` (`UUID FK -> ledger_accounts.id`), `entry_side` (`DEBIT | CREDIT`), `amount_paise` (`BIGINT NOT NULL CHECK (amount_paise > 0)`), `currency` (`VARCHAR(3) NOT NULL DEFAULT 'INR'`), `fund_domain` (`DOMESTIC | FCRA`), `reference_type` (`VARCHAR(64)`), `reference_id` (`VARCHAR(128)`), `narration` (`TEXT`), `reverses_entry_id` (`UUID NULL`), `created_by` (`VARCHAR(128)`), `posted_at` (`TIMESTAMPTZ NOT NULL DEFAULT now()`).
3. **`ledger.pre_arn_pool`**: `id` (`UUID PK`), `pre_arn` (`VARCHAR(64) UNIQUE NOT NULL`), `financial_year` (`VARCHAR(9) NOT NULL`), `status` (`AVAILABLE | ALLOCATED | CANCELLED`), `allocated_donation_id` (`VARCHAR(128) NULL`), `allocated_at` (`TIMESTAMPTZ NULL`), `batch_ref` (`VARCHAR(128) NOT NULL`), `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT now()`).
4. **`ledger.audit_logs`**: `id` (`UUID PK`), `actor_user_id` (`VARCHAR(128) NOT NULL`), `actor_role` (`VARCHAR(64) NOT NULL`), `action` (`VARCHAR(128) NOT NULL`), `target_table` (`VARCHAR(128) NOT NULL`), `target_id` (`VARCHAR(128) NOT NULL`), `metadata_json` (`JSONB NOT NULL DEFAULT '{}'::jsonb`), `ip_hash` (`VARCHAR(128)`), `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT now()`).

## Flow

1. **Schema Registration (`beforeSchemaInit`)**: `@payloadcms/db-postgres` invokes `registerLedgerSchema` in `beforeSchemaInit`, merging `ledger_accounts`, `ledger_entries`, `pre_arn_pool`, and `audit_logs` into Drizzle's `schema.tables` while keeping `push: false` — satisfies REQ-1.
2. **Migration Execution (`up` / `down`)**: Payload migration (`20261222_000001_ledger_isolation`) executes `UP_LEDGER_SQL` (creating `ledger` schema, tables, constraints, indexes, and `prevent_immutable_mutation()` triggers) or `DOWN_LEDGER_SQL` (dropping triggers, tables, function, and schema) — satisfies REQ-1, REQ-5, REQ-6, REQ-7.
3. **Balanced Double-Entry Posting (`postBalancedJournalPair`)**: Validates positive `bigint` `amountPaise`, ISO 4217 3-letter `currency`, matching `fundDomain` on both accounts, and `debitAccountId !== creditAccountId`, then inserts the `DEBIT` and `CREDIT` rows sharing `journalId` inside a single SQL transaction — satisfies REQ-2, REQ-3, REQ-4, REQ-7.
4. **Immutability Enforcement**: Any `UPDATE` or `DELETE` on `ledger.ledger_entries` or `ledger.audit_logs` fires `trg_ledger_entries_immutable` / `trg_audit_logs_immutable` and aborts with `ERRCODE = '45000'` — satisfies REQ-5.

## Key Design Decisions

### Decision 1: Add Direct `drizzle-orm@0.45.2`, `pg@^8.20.0`, and `@types/pg@^8.20.0`
**Chosen:** Pin `drizzle-orm` to `0.45.2` (exact match to `@payloadcms/db-postgres@3.97.0`) plus `pg@^8.20.0` and `@types/pg@^8.20.0`.
**Why:** Satisfies REQ-1, REQ-2 without npm hoisting surprises or Drizzle type incompatibilities across `@payloadcms/drizzle` and `src/db/*`.
**Alternatives rejected:** Relying on undeclared transitive imports (breaks strict npm/PnP resolution).

### Decision 2: `pgSchema('ledger')` + `beforeSchemaInit` + `push: false`
**Chosen:** Define financial tables in `pgSchema('ledger')`, register them via `beforeSchemaInit`, and set `push: false` with explicit SQL/Drizzle migrations.
**Why:** Satisfies REQ-1, REQ-7 and prevents Payload CMS dev auto-push from dropping or mutating financial tables, constraints, or triggers.
**Alternatives rejected:** Payload collections for ledger entries (Payload updates/deletes conflict with append-only financial immutability and `BIGINT` paise arithmetic).

### Decision 3: `BIGINT` with `bigint({ mode: 'bigint' })` and Trigger-Enforced Immutability
**Chosen:** Use PostgreSQL `BIGINT` mapped to JS `bigint`, plus `BEFORE UPDATE OR DELETE` PL/pgSQL trigger `ledger.prevent_immutable_mutation()`.
**Why:** Satisfies REQ-2, REQ-3, REQ-5 — preserves exact integer precision beyond `Number.MAX_SAFE_INTEGER` and guarantees append-only safety even against direct SQL mutations.
**Alternatives rejected:** JS `number` (loses precision above `2^53 - 1`), `FLOAT`/`NUMERIC` for paise, or application-only immutability checks (bypassable in SQL).

**ADR Status:** Accepted — captured in `docs/adr/ADR-001-isolated-postgresql-ledger-schema.md`.

## Security Considerations

### Attack Surfaces
- **SQL Injection**: Medium — dynamic DDL/DML helpers executing against PostgreSQL.
- **Ledger/Audit Tampering**: High — unauthorized `UPDATE`/`DELETE` on posted financial or audit rows.
- **Cross-Domain Fund Mixing (FCRA)**: High — mixing domestic and foreign contribution accounts in one journal entry.
- **Credential Exposure**: Medium — database errors exposing connection string details.

### Mitigations
- All application queries use Drizzle parameterized queries or `$1..$N` placeholders; `ledgerSql.ts` contains static DDL only (REQ-5, REQ-7).
- PL/pgSQL `BEFORE UPDATE OR DELETE` triggers enforce append-only immutability at DB level (REQ-5).
- `postBalancedJournalPair()` checks `debitAccount.fundDomain === creditAccount.fundDomain === input.fundDomain` and matching `currency` inside the transaction before insert (REQ-4, REQ-7).
- No connection strings are interpolated into thrown domain errors (REQ-8).

### Security Checklist
- [x] Parameterized queries only (no user-input SQL interpolation)
- [x] Immutability triggers block `UPDATE`/`DELETE` on `ledger_entries` & `audit_logs` (REQ-5)
- [x] `fund_domain` isolation enforced in schema & service layer (REQ-4)
- [x] No sensitive credentials in error messages or logs (REQ-8)

## Error Handling Strategy (optional)

- `LedgerValidationError` is thrown before opening or committing a transaction when `amountPaise <= 0n`, `debitAccountId === creditAccountId`, currency is invalid, or `fundDomain` / `currency` mismatches between debit and credit accounts.
- Database trigger violations (`ERRCODE = '45000'`) propagate clearly without masking constraint failures.

## Testing Strategy Outline (optional)

- Unit tests (always run in `npm test`) verify Drizzle schema definitions (`BIGINT`, `bigint` mode, `fund_domain`, `pre_arn_pool`, `audit_logs`), `beforeSchemaInit` registration with `push: false`, DDL SQL invariants (triggers, `CHECK (amount_paise > 0)`, zero float types), and `postBalancedJournalPair()` validation/precision (`> 10^9` paise and `> Number.MAX_SAFE_INTEGER`) using an in-memory/mock DB runner.
- Live PostgreSQL integration tests (run whenever `TEST_DATABASE_URL` is configured) execute `up` -> balanced pair insert -> `> 10^9` paise precision -> `UPDATE`/`DELETE` trigger rejection -> `down`.

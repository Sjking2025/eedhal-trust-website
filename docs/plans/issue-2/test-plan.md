## Test Plan — Issue #2: Configure PostgreSQL schema, Drizzle isolation, and integer-paise ledger tables

### Test Framework: Vitest (`vitest@^4.1.12`)

### Trace Anchor
Each test cites the REQ-ID it verifies. REQ coverage:
- REQ-1: 2
- REQ-2: 2
- REQ-3: 1
- REQ-4: 1
- REQ-5: 2
- REQ-6: 1
- REQ-7: 2
- REQ-8: 1

### Test Cases

#### Happy Path
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 1 | REQ-1 | unit | `payload.config` enables `push: false`, `beforeSchemaInit`, `migrationDir`, `prodMigrations` | Load `src/payload.config.ts` | `db` adapter options match isolation contract |
| 2 | REQ-1 | unit | `registerLedgerSchema` adds the 4 `ledger.*` tables alongside existing Payload tables | Mock `PostgresSchema` with `users` table | Returns `users` + `ledger_accounts`, `ledger_entries`, `pre_arn_pool`, `audit_logs` |
| 3 | REQ-2 | unit | `ledgerAccounts` & `ledgerEntries` use `bigint` paise and `varchar(3)` currency with zero float columns | Inspect Drizzle table columns & `UP_LEDGER_STATEMENTS` | `amount_paise` is `bigint` (`BIGINT`), `currency` is `varchar(3)`, no `REAL`/`DOUBLE`/`FLOAT` |
| 4 | REQ-6 | unit | `preArnPool` and `auditLogs` define required statutory columns and indexes | Inspect Drizzle columns & `UP_LEDGER_STATEMENTS` | Includes `pre_arn`, `financial_year`, `status`, `allocated_donation_id`, `actor_user_id`, `metadata_json` |
| 5 | REQ-7 | integration | `migrateLedgerUp`/`Down` run DDL cleanly and `postBalancedJournalPair` inserts matching `DEBIT`/`CREDIT` rows | Valid accounts + `150000n` paise (`INR`, `DOMESTIC`) | `DEBIT` and `CREDIT` rows share `journalId` and exact `amountPaise` |

#### Edge Cases
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 6 | REQ-3 | unit/integration | Large INR amounts (`> ₹10 crore` = `1_000_000_000n` & `9_007_199_254_740_993n` paise) preserve exact `bigint` precision | `amountPaise = 9_007_199_254_740_993n` | Exact `bigint` stored/returned with zero precision loss |
| 7 | REQ-8 | unit | Build & unit test suite run cleanly with `TEST_DATABASE_URL` unset | Unset `TEST_DATABASE_URL` | Unit tests pass; live-PG integration test gates cleanly on `TEST_DATABASE_URL` |

#### Error / Failure Cases
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 8 | REQ-2 | unit | `assertPositivePaise` rejects `0n` and negative paise | `0n`, `-500n` | Throws `LedgerValidationError` |
| 9 | REQ-4 | unit | `postBalancedJournalPair` rejects cross-domain (`DOMESTIC` vs `FCRA`) or currency mismatch | Debit `DOMESTIC`/`INR`, Credit `FCRA`/`INR` | Throws `LedgerValidationError`, executes `0` inserts |
| 10 | REQ-7 | unit | `postBalancedJournalPair` rejects self-posting (`debitAccountId === creditAccountId`) and invalid currency | Same account ID or `'IN'` | Throws `LedgerValidationError` |
| 11 | REQ-5 | unit | `UP_LEDGER_STATEMENTS` creates `prevent_immutable_mutation()` `BEFORE UPDATE OR DELETE` triggers on `ledger_entries` & `audit_logs` | Inspect SQL DDL statements | Both triggers and `RAISE EXCEPTION` trigger function present |
| 12 | REQ-5 | integration | Live PostgreSQL rejects SQL `UPDATE` and `DELETE` on `ledger.ledger_entries` and `ledger.audit_logs` *(runs when `TEST_DATABASE_URL` is set)* | `UPDATE`/`DELETE` SQL statement | PostgreSQL raises immutability error (`45000`) |

### Coverage Target
- New code: 80% line coverage
- Critical paths (`ledgerTypes.ts`, `ledgerService.ts`, `ledgerSql.ts`): 100% branch coverage
- All REQ-IDs from `requirements.md` addressed

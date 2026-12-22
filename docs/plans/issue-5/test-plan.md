# Test Plan — Issue #5: PostgreSQL-Backed Background Job Worker & Retry Scheduler

## Traceability Matrix

| Test ID | Category | Requirement / AC | Scenario & Expected Result |
|---|---|---|---|
| `WK-01` | Happy path | `REQ-1`, `REQ-3` | Enqueued job executes once, transitions to `completed`, and records `completedAt` timestamp |
| `WK-02` | Happy path | `REQ-1` | Migration SQL (`UP_JOB_QUEUE_STATEMENTS`) creates `ledger.background_jobs` & `ledger.dead_letter_jobs` cleanly and `DOWN_JOB_QUEUE_STATEMENTS` reverses cleanly |
| `WK-03` | Happy path | `REQ-6` | Queue depth metrics (`pending`, `processing`, `completed`, `deadLetter`, `unresolvedDeadLetters`) and Prometheus formatter return accurate counts |
| `WK-04` | Happy path | `REQ-6` | `GET /api/worker/health` returns HTTP `200` with queue metrics (and HTTP `503` diagnostic when DB check errors) |
| `WK-05` | Edge case | `REQ-2`, `AC-1` | Claim SQL strictly uses `FOR UPDATE SKIP LOCKED` CTE with ordered priority/schedule claim |
| `WK-06` | Edge case | `REQ-2`, `AC-1` | Two concurrent `BackgroundWorker` instances polling 50 queued jobs in parallel complete all 50 with zero duplicate executions and zero dropped jobs |
| `WK-07` | Edge case | `REQ-1` | Duplicate `enqueueJob` calls with the same `idempotencyKey` return existing job without creating duplicate rows |
| `WK-08` | Edge case | `REQ-7`, `AC-3` | Triggering `stop()` / `SIGTERM` stops claiming new queued jobs while waiting for currently running in-flight handlers to finish before shutdown |
| `WK-09` | Error case | `REQ-4`, `AC-2` | Simulated transient failure retries at exact default intervals (`1m`, `5m`, `30m`, `6h` = `60s`, `300s`, `1800s`, `21600s`) and respects custom retry schedules |
| `WK-10` | Error case | `REQ-5`, `AC-2` | Exhausting `maxAttempts` marks `background_jobs.status = 'dead_letter'` and inserts an `unresolved` entry into `ledger.dead_letter_jobs` |
| `WK-11` | Error case | `REQ-5` | `GET/POST /api/admin/dead-letter-jobs` enforces MFA (`403` when unverified/Content role) and allows `Administrator` to inspect & requeue/dismiss with `SETTINGS_EDIT` audit log |
| `WK-12` | Integration | `REQ-8` | Conditional live PostgreSQL `FOR UPDATE SKIP LOCKED` & migration verification when `TEST_DATABASE_URL` is configured (gated cleanly when unset) |

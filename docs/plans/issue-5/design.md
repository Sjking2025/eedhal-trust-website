# Design — Issue #5: PostgreSQL-Backed Background Job Worker & Retry Scheduler

## 1. Architecture Overview

The asynchronous processing tier consists of three decoupled layers sharing the isolated PostgreSQL `ledger` schema:

1. **Schema & Migration Layer (`src/db/jobQueue*.ts`, `src/migrations/20261222_000002_background_job_queue.ts`)**:
   - Defines `ledger.background_jobs` and `ledger.dead_letter_jobs` in Drizzle (`registerLedgerSchema`) and deterministic idempotent SQL DDL.
2. **Queue Service & Retry State Machine (`src/worker/jobQueueService.ts`, `src/worker/retryPolicy.ts`, `src/worker/metrics.ts`)**:
   - Atomic `enqueueJob`, `claimNextJob` (`FOR UPDATE SKIP LOCKED`), `completeJob`, `failOrDeadLetterJob`, `getQueueDepthMetrics`, `listDeadLetterJobs`, `requeueDeadLetterJob`, and `dismissDeadLetterJob`.
3. **Standalone Worker Runtime & HTTP API Surface (`src/worker/backgroundWorker.ts`, `src/worker/index.ts`, `src/app/api/worker/health/route.ts`, `src/app/api/admin/dead-letter-jobs/route.ts`)**:
   - Concurrent-safe polling loop with per-worker concurrency cap, in-flight promise tracking, graceful `SIGTERM`/`SIGINT` drain, `/health` & `/metrics` HTTP endpoints, and MFA/RBAC-protected admin DLQ inspection/requeue routes.

---

## 2. Database Schema Design

### `ledger.background_jobs`
```sql
CREATE TABLE IF NOT EXISTS ledger.background_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type VARCHAR(64) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key VARCHAR(160) NULL UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'dead_letter')),
  priority INTEGER NOT NULL DEFAULT 100,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  backoff_ms_schedule JSONB NOT NULL DEFAULT '[60000, 300000, 1800000, 21600000]'::jsonb,
  run_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_at TIMESTAMPTZ NULL,
  locked_by VARCHAR(128) NULL,
  last_error TEXT NULL,
  completed_at TIMESTAMPTZ NULL,
  dead_lettered_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_background_jobs_claim
  ON ledger.background_jobs (status, run_at, priority, created_at);
```

### `ledger.dead_letter_jobs`
```sql
CREATE TABLE IF NOT EXISTS ledger.dead_letter_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL UNIQUE REFERENCES ledger.background_jobs(id) ON DELETE RESTRICT,
  job_type VARCHAR(64) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempts INTEGER NOT NULL CHECK (attempts >= 1),
  max_attempts INTEGER NOT NULL CHECK (max_attempts >= 1),
  last_error TEXT NOT NULL,
  failed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolution_status VARCHAR(24) NOT NULL DEFAULT 'unresolved'
    CHECK (resolution_status IN ('unresolved', 'requeued', 'dismissed')),
  resolved_by VARCHAR(128) NULL,
  resolved_at TIMESTAMPTZ NULL,
  resolution_note TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_dead_letter_jobs_status_failed
  ON ledger.dead_letter_jobs (resolution_status, failed_at DESC);
```

---

## 3. Atomic Claiming & Retry State Machine

### Claim Query (`FOR UPDATE SKIP LOCKED`)
```sql
WITH next_job AS (
  SELECT id
  FROM ledger.background_jobs
  WHERE status = 'pending'
    AND run_at <= $1
  ORDER BY priority ASC, run_at ASC, created_at ASC
  FOR UPDATE SKIP LOCKED
  LIMIT 1
)
UPDATE ledger.background_jobs AS j
SET
  status = 'processing',
  locked_at = $1,
  locked_by = $2,
  attempts = j.attempts + 1,
  updated_at = $1
FROM next_job
WHERE j.id = next_job.id
RETURNING
  j.id, j.job_type, j.payload, j.idempotency_key, j.status,
  j.priority, j.attempts, j.max_attempts, j.backoff_ms_schedule,
  j.run_at, j.locked_at, j.locked_by, j.last_error,
  j.completed_at, j.dead_lettered_at, j.created_at, j.updated_at;
```

### Backoff & Dead-Letter Decision (`retryPolicy.ts`)
- Default schedule: `DEFAULT_BACKOFF_SCHEDULE_MS = [60_000, 300_000, 1_800_000, 21_600_000]` (`1m`, `5m`, `30m`, `6h`).
- Default `maxAttempts = 5`:
  - Attempt 1 fails (`attempts = 1 < 5`) -> retry delay index `0` = `60_000ms` (`1m`)
  - Attempt 2 fails (`attempts = 2 < 5`) -> retry delay index `1` = `300_000ms` (`5m`)
  - Attempt 3 fails (`attempts = 3 < 5`) -> retry delay index `2` = `1_800_000ms` (`30m`)
  - Attempt 4 fails (`attempts = 4 < 5`) -> retry delay index `3` = `21_600_000ms` (`6h`)
  - Attempt 5 fails (`attempts = 5 >= 5`) -> dead-lettered into `ledger.dead_letter_jobs` and marked `status = 'dead_letter'`.
- Custom schedules clamp at the final delay element if `maxAttempts - 1 > schedule.length`.

---

## 4. Graceful `SIGTERM` Drain & Worker Health

- `BackgroundWorker`:
  - Tracks `running`, `stopping`, and `inFlightPromises: Set<Promise<void>>`.
  - Polls on a bounded timer (`pollIntervalMs`, default `1000`) up to `concurrency` (default `4`).
  - On `stop(shutdownTimeoutMs = 30_000)` triggered by `SIGTERM`/`SIGINT`:
    1. Sets `stopping = true` and clears pending poll timer immediately so **no new jobs are claimed**.
    2. Awaits `Promise.race([Promise.allSettled(inFlightPromises), timeout])` so active handlers complete and persist `completed`/`pending`/`dead_letter` status before shutdown.
    3. Reports `{ drainedGracefully: boolean, completedBeforeExit: number, timedOutJobs: number }`.
- Worker HTTP endpoints (`/health` & `/metrics`):
  - Returns JSON (`status`, `worker`, `queue` counts including `pending`, `processing`, `completed`, `deadLetter`, `unresolvedDeadLetters`, `oldestPendingAgeSeconds`, `activeWorkers`) or Prometheus-compatible text on `/metrics?format=prom`.
- App Router routes:
  - `GET /api/worker/health` (`src/app/api/worker/health/route.ts` -> `src/worker/workerHealthHandler.ts`)
  - `GET /api/admin/dead-letter-jobs` & `POST /api/admin/dead-letter-jobs` (`src/app/api/admin/dead-letter-jobs/route.ts` -> `src/worker/deadLetterAdminHandler.ts`), enforcing `resolveStaffSessionFromRequest`, `assertStaffSession`, `requirePermission` (`settings` `read` / `update`), and `recordAuditEvent` (`SETTINGS_EDIT`).

---

## 5. Module Layout

| File | Purpose |
|---|---|
| `src/db/jobQueueTypes.ts` | Domain types & validation helpers for jobs, backoff, DLQ records, metrics |
| `src/db/jobQueueSchema.ts` | Drizzle schema definitions (`backgroundJobs`, `deadLetterJobs`) |
| `src/db/jobQueueSql.ts` | Idempotent `CREATE TABLE` / `CREATE INDEX` / `DROP` SQL statements |
| `src/db/migrateJobQueue.ts` | Parameterized up/down SQL runner (`migrateJobQueueUp` / `migrateJobQueueDown`) |
| `src/migrations/20261222_000002_background_job_queue.ts` | Payload migration invoking `migrateJobQueueUp`/`Down` |
| `src/db/ledgerSchema.ts`, `src/migrations/index.ts` | Register new tables & migration |
| `src/worker/retryPolicy.ts` | Backoff schedule math & dead-letter evaluation |
| `src/worker/metrics.ts` | Queue-depth snapshot & Prometheus/JSON metrics builder |
| `src/worker/jobQueueService.ts` | Transactional queue service (`enqueueJob`, `claimNextJob`, `completeJob`, `failOrDeadLetterJob`, DLQ admin operations) |
| `src/worker/backgroundWorker.ts` | Polling worker, concurrency limiter, `SIGTERM` drain, health HTTP helper |
| `src/worker/index.ts` | Standalone Node.js worker entrypoint (`tsx src/worker/index.ts`) |
| `src/worker/exports.ts` | Barrel exports for application/test imports |
| `src/worker/workerHealthHandler.ts`, `src/app/api/worker/health/route.ts` | Next.js queue health endpoint |
| `src/worker/deadLetterAdminHandler.ts`, `src/app/api/admin/dead-letter-jobs/route.ts` | Staff-protected dead-letter inspection & requeue/dismiss endpoint |
| `tests/worker.test.ts` | Comprehensive unit, concurrency (`2 x 50`), backoff, DLQ, metrics & `SIGTERM` drain tests |

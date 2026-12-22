# Tasks — Issue #5: PostgreSQL-Backed Background Job Worker & Retry Scheduler

## Plan Summary
- **Issue:** `#5` — Build PostgreSQL-backed background job worker and retry scheduler
- **Branch:** `feature/5-pg-background-job-worker`
- **Groups:** 5 groups (`9` implementation/verification tasks)

---

### Group 1: Queue Schema DDL & Retry/Metrics Pure Modules

**parallel: true**
**depends_on: none**

#### Task 1.1: Create job queue types, Drizzle schema, and PostgreSQL DDL (`src/db/jobQueue*.ts`)
- [x] Create `src/db/jobQueueTypes.ts` with `JobStatus`, `DeadLetterResolutionStatus`, `BackgroundJobRecord`, `DeadLetterJobRecord`, `EnqueueJobInput`, `QueueDepthMetrics`, and `JobQueueValidationError`
- [x] Create `src/db/jobQueueSchema.ts` defining `backgroundJobs` and `deadLetterJobs` in `ledgerSchema` (`pgSchema('ledger')`) with check constraints and indexes
- [x] Create `src/db/jobQueueSql.ts` exporting `UP_JOB_QUEUE_STATEMENTS` and `DOWN_JOB_QUEUE_STATEMENTS`
- **Reference:** REQ-1
- **Files:** `src/db/jobQueueTypes.ts`, `src/db/jobQueueSchema.ts`, `src/db/jobQueueSql.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 1.2: Implement retry policy (`1m`, `5m`, `30m`, `6h`) and queue metrics formatter (`src/worker/retryPolicy.ts`, `src/worker/metrics.ts`)
- [x] Create `src/worker/retryPolicy.ts` exporting `DEFAULT_BACKOFF_SCHEDULE_MS` (`[60_000, 300_000, 1_800_000, 21_600_000]`), `DEFAULT_MAX_ATTEMPTS` (`5`), `normalizeBackoffSchedule`, `computeNextRetryDelayMs`, `evaluateJobFailure`, and `sanitizeJobError`
- [x] Create `src/worker/metrics.ts` exporting `WorkerRuntimeSnapshot`, `CombinedWorkerHealth`, `buildWorkerHealthPayload`, and `formatPrometheusWorkerMetrics`
- **Reference:** REQ-4, REQ-6, NFR-3
- **Files:** `src/worker/retryPolicy.ts`, `src/worker/metrics.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

---

### Group 2: Queue Migrations & Transactional `FOR UPDATE SKIP LOCKED` Queue Service

**parallel: false**
**depends_on: Group 1**

#### Task 2.1: Wire job queue migration and register tables in `ledgerSchema`
- [x] Create `src/db/migrateJobQueue.ts` exporting `migrateJobQueueUp` and `migrateJobQueueDown`
- [x] Create `src/migrations/20261222_000002_background_job_queue.ts` and register it in `src/migrations/index.ts`
- [x] Re-export `backgroundJobs` and `deadLetterJobs` in `src/db/ledgerSchema.ts` inside `ledgerTables` (shared `ledgerNamespace.ts` prevents circular imports) so `registerLedgerSchema` registers them into Payload's Drizzle schema
- **Reference:** REQ-1
- **Files:** `src/db/ledgerNamespace.ts`, `src/db/jobQueueSchema.ts`, `src/db/migrateJobQueue.ts`, `src/migrations/20261222_000002_background_job_queue.ts`, `src/migrations/index.ts`, `src/db/ledgerSchema.ts`
- **Verification:** `npx tsc --noEmit`, `npm run lint`, and `npm test` exit `0`
- **Status:** done

#### Task 2.2: Implement `src/worker/jobQueueService.ts`
- [x] Implement `enqueueJob`, `claimNextJob` (atomic CTE using `FOR UPDATE SKIP LOCKED LIMIT 1`), `completeJob`, `failOrDeadLetterJob` (retry vs atomic dead-letter upsert into `ledger.dead_letter_jobs`), `getQueueDepthMetrics`, `listDeadLetterJobs`, `requeueDeadLetterJob`, and `dismissDeadLetterJob`
- **Reference:** REQ-2, REQ-3, REQ-4, REQ-5, REQ-6
- **Files:** `src/worker/jobQueueService.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

---

### Group 3: Background Worker Loop, Graceful `SIGTERM` Drain & CLI Entrypoint

**parallel: false**
**depends_on: Group 2**

#### Task 3.1: Implement `BackgroundWorker` in `src/worker/backgroundWorker.ts`
- [x] Implement `BackgroundWorker` class supporting handler registration (`registerHandler`), concurrent polling (`pollOnce`, `start`, `stop`), in-flight tracking without dropping active jobs on `SIGTERM`, idle health snapshot (`getSnapshot`), and optional HTTP `/health` & `/metrics` listener (`createWorkerHttpServer`)
- **Reference:** REQ-2, REQ-3, REQ-4, REQ-5, REQ-6, REQ-7
- **Files:** `src/worker/backgroundWorker.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 3.2: Create standalone worker CLI entrypoint & barrel exports (`src/worker/index.ts`, `src/worker/exports.ts`)
- [x] Create `src/worker/exports.ts` exporting public queue, retry, metrics, worker, and handler APIs
- [x] Create `src/worker/index.ts` configuring `pg.Pool` via `assertDatabaseUrlConfigured`, registering baseline job handlers, binding `SIGTERM`/`SIGINT` graceful shutdown handlers, starting `BackgroundWorker` + health server when invoked directly, and exposing `createWorkerPool`
- [x] Install `tsx` (`npm install tsx`) and add `"worker": "tsx src/worker/index.ts"` script to `package.json`
- **Reference:** REQ-6, REQ-7, NFR-2
- **Files:** `src/worker/exports.ts`, `src/worker/index.ts`, `package.json`, `package-lock.json`
- **Verification:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` exit `0`
- **Status:** done

---

### Group 4: Next.js Queue Health & Admin Dead-Letter API Endpoints

**parallel: true**
**depends_on: Group 3**

#### Task 4.1: Implement `GET /api/worker/health` endpoint
- [x] Create `src/worker/workerHealthHandler.ts` exporting `handleWorkerHealthGet(request, deps)` returning HTTP `200` with queue depth counts (and `503` diagnostic when DB check explicitly fails, without throwing unhandled errors)
- [x] Create `src/app/api/worker/health/route.ts` exporting `dynamic = 'force-dynamic'` and `GET`
- **Reference:** REQ-6
- **Files:** `src/worker/workerHealthHandler.ts`, `src/app/api/worker/health/route.ts`
- **Verification:** `npx tsc --noEmit` and `npm run build` exit `0`
- **Status:** done

#### Task 4.2: Implement `GET` & `POST /api/admin/dead-letter-jobs` endpoints
- [x] Create `src/worker/deadLetterAdminHandler.ts` exporting `handleDeadLetterGet(request, deps)` and `handleDeadLetterPost(request, deps)` enforcing `resolveStaffSessionFromRequest`, `assertStaffSession`, RBAC `settings` (`read` / `update`), requeue/dismiss transitions, and `SETTINGS_EDIT` audit logging
- [x] Create `src/app/api/admin/dead-letter-jobs/route.ts` exporting `dynamic = 'force-dynamic'`, `GET`, and `POST`
- **Reference:** REQ-5
- **Files:** `src/worker/deadLetterAdminHandler.ts`, `src/app/api/admin/dead-letter-jobs/route.ts`, `src/worker/exports.ts`
- **Verification:** `npx tsc --noEmit` and `npm run build` exit `0`
- **Status:** done

---

### Group 5: Comprehensive Tests & Full Verification

**parallel: false**
**depends_on: Group 4**

#### Task 5.1: Write `tests/worker.test.ts` and run full verification (`tsc`, `eslint`, `next build`, `vitest`, conditional PG)
- [x] Create `tests/worker.test.ts` covering:
  - Happy path: enqueued job executes once, marks `completed`, and records `completedAt`
  - Edge case: two concurrent `BackgroundWorker` instances polling 50 jobs in parallel complete all 50 with zero duplicates and atomic `FOR UPDATE SKIP LOCKED` SQL verification
  - Error case: transient failures schedule backoff at `1m`, `5m`, `30m`, `6h` (`[60_000, 300_000, 1_800_000, 21_600_000]`) and move exhausted jobs into `ledger.dead_letter_jobs`
  - Admin DLQ requeue/dismiss via RBAC + MFA + audit log (`403` for non-privileged role, `200` for `Administrator`)
  - `GET /api/worker/health` queue-depth metrics and Prometheus formatter
  - Graceful `SIGTERM` (`stop()`) drains all in-flight jobs without dropping or double-claiming
  - Conditional live PG `FOR UPDATE SKIP LOCKED` / migration verification when `TEST_DATABASE_URL` is configured (`TEST_DATABASE_URL` unset in this environment; unit/mocked suite passes cleanly)
- [x] Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `npm test`
- **Reference:** REQ-1..REQ-8
- **Files:** `tests/worker.test.ts`
- **Verification:** All 4 verification commands exit `0` with all unit/integration tests passing (`7` test files, `61/61` tests passed)
- **Status:** done

---

## Dependencies

```text
Group 1 (Schema DDL + Retry/Metrics, parallel: true)
         ↓
Group 2 (Migration + FOR UPDATE SKIP LOCKED Service, parallel: false)
         ↓
Group 3 (BackgroundWorker + SIGTERM Drain + CLI, parallel: false)
         ↓
Group 4 (Worker Health & Admin DLQ Routes, parallel: true)
         ↓
Group 5 (Worker Tests & Full Verification, parallel: false)
```

## Definition of Done

- [x] All tasks marked `Status: done`
- [x] `npm run build` — zero errors
- [x] `npm run lint` — zero errors
- [x] `npm test` — all pass
- [x] All REQ-IDs (`REQ-1`..`REQ-8`) addressed

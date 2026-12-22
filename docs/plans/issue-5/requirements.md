# Requirements — Issue #5: PostgreSQL-Backed Background Job Worker & Retry Scheduler

## Context & Scope

Create an independent Node.js worker process and PostgreSQL-backed queue tier (`ledger.background_jobs` + `ledger.dead_letter_jobs`) to process asynchronous, retryable workloads (PDF receipt rendering, Email/WhatsApp delivery, social media polling, and nightly bank-vs-ledger checks) without adding donor-facing HTTP latency.

This specification translates GitHub Issue `#5` (`v0.1 — Foundation, Database & Admin Core`) and SRS §2.1, §4, and §5 into verifiable requirements.

---

## Functional Requirements

### REQ-1: Isolated PostgreSQL Job Queue & Dead-Letter Schema (`AC-1`, `AC-2`)
- **WHEN** database migrations run (`src/migrations/20261222_000002_background_job_queue.ts`), **THE SYSTEM SHALL** create `ledger.background_jobs` and `ledger.dead_letter_jobs` inside the isolated `ledger` schema (registered in `registerLedgerSchema` alongside `push: false` Payload config).
- `ledger.background_jobs` **SHALL** store `id`, `job_type`, `payload`, optional unique `idempotency_key`, `status` (`pending` | `processing` | `completed` | `dead_letter`), `priority`, `attempts`, `max_attempts`, `backoff_ms_schedule`, `run_at`, `locked_at`, `locked_by`, `last_error`, `completed_at`, `dead_lettered_at`, `created_at`, and `updated_at`, indexed by `(status, run_at, priority)`.
- `ledger.dead_letter_jobs` **SHALL** capture exhausted jobs with `job_id`, `job_type`, `payload`, `attempts`, `max_attempts`, `last_error`, `failed_at`, and admin `resolution_status` (`unresolved` | `requeued` | `dismissed`).
- **Priority:** High

### REQ-2: Atomic Non-Overlapping Job Claiming (`AC-1`)
- **WHEN** one or more concurrent workers poll for ready work (`status = 'pending' AND run_at <= now`), **THE SYSTEM SHALL** claim at most one job per poll query using an atomic PostgreSQL CTE `UPDATE ... FROM (SELECT id ... FOR UPDATE SKIP LOCKED LIMIT 1) ... RETURNING *`.
- Two parallel workers polling concurrently **SHALL** process all enqueued jobs (`50` jobs in concurrency verification) with **zero duplicates** and **zero skipped jobs**.
- **Priority:** High

### REQ-3: Job Execution & Completion Recording
- **WHEN** a registered job handler executes and resolves without error, **THE SYSTEM SHALL** mark the job `status = 'completed'`, clear lock fields (`locked_at`, `locked_by`), and persist a non-null `completed_at` timestamp.
- **Priority:** High

### REQ-4: Configurable Retry Backoff (`1m`, `5m`, `30m`, `6h`) (`AC-2`)
- **WHEN** a job handler throws an error and `attempts < max_attempts`, **THE SYSTEM SHALL** reschedule the job back to `status = 'pending'` with `run_at = now + delayMs` derived from configurable backoff intervals defaulting to `[60_000, 300_000, 1_800_000, 21_600_000]` ms (`1m`, `5m`, `30m`, `6h`), recording `last_error` and clearing lock ownership.
- **Priority:** High

### REQ-5: Admin Dead-Letter Queue Escalation & Resolution (`AC-2`)
- **WHEN** a failing job exhausts `attempts >= max_attempts`, **THE SYSTEM SHALL** atomically transition the job to `status = 'dead_letter'` with `dead_lettered_at` AND upsert a corresponding record in `ledger.dead_letter_jobs` (`resolution_status = 'unresolved'`).
- **WHEN** authenticated staff inspect or act on failed jobs via `GET /api/admin/dead-letter-jobs` and `POST /api/admin/dead-letter-jobs` (actions: `requeue` | `dismiss`), **THE SYSTEM SHALL** enforce active MFA (`assertStaffSession`), 5-role RBAC (`settings` `read` for listing; `settings` `update` for mutating), and log a `SETTINGS_EDIT` audit record to `ledger.audit_logs`.
- **Priority:** High

### REQ-6: Worker Health & Queue-Depth Metrics (`AC-3`)
- **WHEN** queried via the worker's built-in HTTP server (`/health`, `/metrics`) or Next.js `GET /api/worker/health`, **THE SYSTEM SHALL** return structured queue-depth metrics (`pending`, `processing`, `completed`, `deadLetter`, `unresolvedDeadLetters`, `oldestPendingAgeSeconds`, `activeWorkers`) plus worker liveness metadata (`workerId`, `running`, `stopping`, `inFlightCount`).
- **Priority:** High

### REQ-7: Graceful `SIGTERM` Shutdown Without Dropping In-Flight Jobs (`AC-3`)
- **WHEN** the worker receives `SIGTERM` or `SIGINT` (or `worker.stop()` is called), **THE SYSTEM SHALL** immediately stop claiming new jobs, await completion of all currently executing in-flight handlers (bounded by configurable `shutdownTimeoutMs`), close owned HTTP/database resources, and resolve cleanly with exit code `0`.
- **Priority:** High

### REQ-8: Conditional Live PostgreSQL Verification
- Unit and concurrency tests **SHALL** execute deterministically without live database credentials (`TEST_DATABASE_URL` unset), and live `FOR UPDATE SKIP LOCKED` / migration verification **SHALL** run conditionally whenever `TEST_DATABASE_URL` is present.
- **Priority:** Medium

---

## Non-Functional Requirements

- **NFR-1 (Zero Double Execution):** Atomic row locking guarantees strictly single-claim ownership per attempt.
- **NFR-2 (Decoupled Runtime):** Standalone Node.js worker (`npm run worker` -> `tsx src/worker/index.ts`) shares domain modules without booting Next.js HTTP server.
- **NFR-3 (Observability & Bounded Errors):** Stored `last_error` messages are sanitized/truncated (`<= 2000` chars) and never expose secrets (`DATABASE_URL`, API keys).
- **NFR-4 (Strict Type Safety):** Zero `any` leaks, `tsc --noEmit`, `eslint`, and `next build` pass cleanly.

---

## Out of Scope

- Specific job payload implementations (PDF Chromium receipt rendering, Amazon SES/WhatsApp sends, Instagram/Facebook/YouTube sync, nightly bank reconciliation) — delivered in Issues `#11`–`#20` (`v0.3` and `v0.4`).
- Multi-region queue sharding or external brokers (Redis/SQS).

---

## Constraints & Risks

- **PostgreSQL-only environment:** `TEST_DATABASE_URL` is not configured in local CI sandbox; live PostgreSQL transaction isolation is verified via SQL structural assertions + transactional row-lock mock harness + gated `TEST_DATABASE_URL` suite.
- **Next.js 16 App Router exports:** API `route.ts` files must export only HTTP handlers and `dynamic`, keeping injectable handler functions in `src/worker/`.

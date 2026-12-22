import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { StaffSessionContext } from '@/auth';
import type { LedgerPoolLike, LedgerQueryClient, ReleasableLedgerClient } from '@/db/ledgerService';
import {
  BackgroundWorker,
  buildWorkerHealthPayload,
  CLAIM_NEXT_JOB_SQL,
  claimNextJob,
  completeJob,
  computeNextRetryDelayMs,
  createWorkerHttpServer,
  DEFAULT_BACKOFF_SCHEDULE_MS,
  enqueueJob,
  failOrDeadLetterJob,
  formatPrometheusWorkerMetrics,
  getQueueDepthMetrics,
  handleDeadLetterGet,
  handleDeadLetterPost,
  handleWorkerHealthGet,
  listDeadLetterJobs,
  migrateJobQueueDown,
  migrateJobQueueUp,
  sanitizeJobError,
} from '@/worker/exports';

interface StoredJobRow {
  id: string;
  job_type: string;
  payload: Record<string, unknown>;
  idempotency_key: string | null;
  status: 'pending' | 'processing' | 'completed' | 'dead_letter';
  priority: number;
  attempts: number;
  max_attempts: number;
  backoff_ms_schedule: number[];
  run_at: string;
  locked_at: string | null;
  locked_by: string | null;
  last_error: string | null;
  completed_at: string | null;
  dead_lettered_at: string | null;
  created_at: string;
  updated_at: string;
}

interface StoredDeadLetterRow {
  id: string;
  job_id: string;
  job_type: string;
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
  last_error: string;
  failed_at: string;
  resolution_status: 'unresolved' | 'requeued' | 'dismissed';
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_note: string | null;
}

/**
 * In-memory PostgreSQL executor modeling `FOR UPDATE SKIP LOCKED`, transactions,
 * dead-letter upserts, queue metrics aggregations, and audit log inserts.
 */
function createMockWorkerPool(options?: { failAllQueries?: boolean }): {
  pool: LedgerPoolLike;
  jobs: StoredJobRow[];
  deadLetters: StoredDeadLetterRow[];
  auditInserts: Array<{ text: string; values?: readonly unknown[] }>;
} {
  const jobs: StoredJobRow[] = [];
  const deadLetters: StoredDeadLetterRow[] = [];
  const auditInserts: Array<{ text: string; values?: readonly unknown[] }> = [];
  let nowTick = 0;

  const queryClient: LedgerQueryClient = {
    async query<R>(text: string, values: readonly unknown[] = []) {
      if (options?.failAllQueries) {
        throw new Error('Simulated PostgreSQL failure for postgres://user:pass@localhost/db');
      }

      const normalized = text.replace(/\s+/g, ' ').trim();
      if (
        normalized === 'BEGIN' ||
        normalized === 'COMMIT' ||
        normalized === 'ROLLBACK'
      ) {
        return { rows: [] as R[] };
      }

      if (normalized.startsWith('INSERT INTO ledger.background_jobs')) {
        const [
          jobType,
          payloadJson,
          idempotencyKey,
          status,
          priority,
          attempts,
          maxAttempts,
          backoffJson,
          runAtIso,
        ] = values;

        const keyStr = idempotencyKey === null ? null : String(idempotencyKey);
        if (
          keyStr &&
          jobs.some((existing) => existing.idempotency_key === keyStr) &&
          normalized.includes('ON CONFLICT (idempotency_key) DO NOTHING')
        ) {
          return { rows: [] as R[] };
        }

        nowTick += 1;
        const createdIso = new Date(1_766_400_000_000 + nowTick).toISOString();
        const row: StoredJobRow = {
          id: randomUUID(),
          job_type: String(jobType),
          payload: JSON.parse(String(payloadJson)) as Record<string, unknown>,
          idempotency_key: keyStr,
          status: status as StoredJobRow['status'],
          priority: Number(priority),
          attempts: Number(attempts),
          max_attempts: Number(maxAttempts),
          backoff_ms_schedule: JSON.parse(String(backoffJson)) as number[],
          run_at: String(runAtIso),
          locked_at: null,
          locked_by: null,
          last_error: null,
          completed_at: null,
          dead_lettered_at: null,
          created_at: createdIso,
          updated_at: createdIso,
        };
        jobs.push(row);
        return { rows: [{ ...row }] as unknown as R[] };
      }

      if (normalized.includes('FROM ledger.background_jobs WHERE idempotency_key = $1')) {
        const found = jobs.find((j) => j.idempotency_key === String(values[0]));
        return { rows: (found ? [{ ...found }] : []) as unknown as R[] };
      }

      if (normalized.includes('FOR UPDATE SKIP LOCKED')) {
        const [nowIso, workerId] = values;
        const nowMs = new Date(String(nowIso)).getTime();
        const ready = jobs
          .filter((j) => j.status === 'pending' && new Date(j.run_at).getTime() <= nowMs)
          .sort((a, b) => {
            if (a.priority !== b.priority) {
              return a.priority - b.priority;
            }
            const runDiff = new Date(a.run_at).getTime() - new Date(b.run_at).getTime();
            if (runDiff !== 0) {
              return runDiff;
            }
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          });

        const next = ready[0];
        if (!next) {
          return { rows: [] as R[] };
        }
        next.status = 'processing';
        next.locked_at = String(nowIso);
        next.locked_by = String(workerId);
        next.attempts += 1;
        next.updated_at = String(nowIso);
        return { rows: [{ ...next }] as unknown as R[] };
      }

      if (normalized.includes("SET status = 'completed'")) {
        const [jobId, workerId, completedIso] = values;
        const target = jobs.find(
          (j) =>
            j.id === String(jobId) &&
            j.status === 'processing' &&
            j.locked_by === String(workerId),
        );
        if (!target) {
          return { rows: [] as R[] };
        }
        target.status = 'completed';
        target.completed_at = String(completedIso);
        target.locked_at = null;
        target.locked_by = null;
        target.updated_at = String(completedIso);
        return { rows: [{ ...target }] as unknown as R[] };
      }

      if (normalized.includes("SET status = 'pending'") && normalized.includes('run_at = $3')) {
        const [jobId, workerId, nextRunAtIso, lastError, updatedIso] = values;
        const target = jobs.find(
          (j) =>
            j.id === String(jobId) &&
            j.status === 'processing' &&
            j.locked_by === String(workerId),
        );
        if (!target) {
          return { rows: [] as R[] };
        }
        target.status = 'pending';
        target.run_at = String(nextRunAtIso);
        target.locked_at = null;
        target.locked_by = null;
        target.last_error = String(lastError);
        target.updated_at = String(updatedIso);
        return { rows: [{ ...target }] as unknown as R[] };
      }

      if (normalized.includes("SET status = 'dead_letter'")) {
        const [jobId, workerId, failedIso, lastError] = values;
        const target = jobs.find(
          (j) =>
            j.id === String(jobId) &&
            j.status === 'processing' &&
            j.locked_by === String(workerId),
        );
        if (!target) {
          return { rows: [] as R[] };
        }
        target.status = 'dead_letter';
        target.dead_lettered_at = String(failedIso);
        target.locked_at = null;
        target.locked_by = null;
        target.last_error = String(lastError);
        target.updated_at = String(failedIso);
        return { rows: [{ ...target }] as unknown as R[] };
      }

      if (normalized.startsWith('INSERT INTO ledger.dead_letter_jobs')) {
        const [jobId, jobType, payloadJson, attempts, maxAttempts, lastError, failedIso] =
          values;
        const existing = deadLetters.find((d) => d.job_id === String(jobId));
        if (existing) {
          existing.attempts = Number(attempts);
          existing.max_attempts = Number(maxAttempts);
          existing.last_error = String(lastError);
          existing.failed_at = String(failedIso);
          existing.resolution_status = 'unresolved';
          existing.resolved_by = null;
          existing.resolved_at = null;
          existing.resolution_note = null;
          return { rows: [{ ...existing }] as unknown as R[] };
        }
        const dlq: StoredDeadLetterRow = {
          id: randomUUID(),
          job_id: String(jobId),
          job_type: String(jobType),
          payload: JSON.parse(String(payloadJson)) as Record<string, unknown>,
          attempts: Number(attempts),
          max_attempts: Number(maxAttempts),
          last_error: String(lastError),
          failed_at: String(failedIso),
          resolution_status: 'unresolved',
          resolved_by: null,
          resolved_at: null,
          resolution_note: null,
        };
        deadLetters.push(dlq);
        return { rows: [{ ...dlq }] as unknown as R[] };
      }

      if (normalized.includes('AS oldest_pending_age_seconds')) {
        const nowMs = new Date(String(values[0])).getTime();
        const pendingJobs = jobs.filter((j) => j.status === 'pending');
        const oldestPendingMs =
          pendingJobs.length > 0
            ? Math.min(...pendingJobs.map((j) => new Date(j.run_at).getTime()))
            : nowMs;
        const processingWorkers = new Set(
          jobs.filter((j) => j.status === 'processing' && j.locked_by).map((j) => j.locked_by),
        );
        return {
          rows: [
            {
              pending: pendingJobs.length,
              processing: jobs.filter((j) => j.status === 'processing').length,
              completed: jobs.filter((j) => j.status === 'completed').length,
              dead_letter: jobs.filter((j) => j.status === 'dead_letter').length,
              active_workers: processingWorkers.size,
              oldest_pending_age_seconds: Math.max(0, (nowMs - oldestPendingMs) / 1000),
            },
          ] as unknown as R[],
        };
      }

      if (normalized.includes('AS unresolved_dead_letters')) {
        return {
          rows: [
            {
              unresolved_dead_letters: deadLetters.filter(
                (d) => d.resolution_status === 'unresolved',
              ).length,
            },
          ] as unknown as R[],
        };
      }

      if (normalized.includes('FROM ledger.dead_letter_jobs')) {
        const hasFilter = normalized.includes('WHERE resolution_status = $1');
        const filtered = hasFilter
          ? deadLetters.filter((d) => d.resolution_status === String(values[0]))
          : deadLetters;
        const limit = Number(hasFilter ? values[1] : values[0]);
        return {
          rows: filtered
            .slice()
            .sort((a, b) => new Date(b.failed_at).getTime() - new Date(a.failed_at).getTime())
            .slice(0, limit) as unknown as R[],
        };
      }

      if (normalized.startsWith('UPDATE ledger.dead_letter_jobs')) {
        const [dlqId, resolvedBy, resolvedIso, note] = values;
        const dlq = deadLetters.find((d) => d.id === String(dlqId));
        if (!dlq) {
          return { rows: [] as R[] };
        }
        dlq.resolution_status = normalized.includes("'requeued'") ? 'requeued' : 'dismissed';
        dlq.resolved_by = String(resolvedBy);
        dlq.resolved_at = String(resolvedIso);
        dlq.resolution_note = String(note);
        return { rows: [{ ...dlq }] as unknown as R[] };
      }

      if (normalized.includes('attempts = 0, run_at = $2')) {
        const [jobId, nowIso] = values;
        const target = jobs.find((j) => j.id === String(jobId));
        if (!target) {
          return { rows: [] as R[] };
        }
        target.status = 'pending';
        target.attempts = 0;
        target.run_at = String(nowIso);
        target.locked_at = null;
        target.locked_by = null;
        target.dead_lettered_at = null;
        target.last_error = null;
        target.updated_at = String(nowIso);
        return { rows: [{ ...target }] as unknown as R[] };
      }

      if (normalized.startsWith('INSERT INTO ledger.audit_logs')) {
        auditInserts.push({ text, values });
        return {
          rows: [{ id: `audit-${auditInserts.length}` }] as unknown as R[],
        };
      }

      return { rows: [] as R[] };
    },
  };

  const pool: LedgerPoolLike = {
    query: queryClient.query,
    async connect(): Promise<ReleasableLedgerClient> {
      return {
        query: queryClient.query,
        release: () => undefined,
      };
    },
  };

  return { pool, jobs, deadLetters, auditInserts };
}

function makeStaffSession(role: StaffSessionContext['role']): StaffSessionContext {
  return {
    userId: `staff-${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@eedhaltrust.org`,
    role,
    isActive: true,
    mfaEnabled: true,
    mfaVerified: true,
    lastActivityAt: 1_766_400_000_000 - 30_000,
  };
}

describe('PostgreSQL background job worker & retry scheduler', () => {
  describe('happy path', () => {
    it('WK-01 (REQ-3): should execute an enqueued job once, mark completed, and record completedAt', async () => {
      const { pool, jobs } = createMockWorkerPool();
      const executed: string[] = [];

      const job = await enqueueJob(pool, {
        jobType: 'pdf_receipt',
        payload: { receiptNo: 'EET/2026-27/D/000001' },
      });
      expect(job.status).toBe('pending');
      expect(job.attempts).toBe(0);

      const worker = new BackgroundWorker({ executor: pool, workerId: 'worker-1' });
      worker.registerHandler<{ receiptNo: string }>('pdf_receipt', async (claimed) => {
        executed.push(claimed.payload.receiptNo);
      });

      const batch = await worker.pollOnce();
      expect(batch).toEqual({
        claimed: 1,
        completed: 1,
        retried: 0,
        deadLettered: 0,
      });
      expect(executed).toEqual(['EET/2026-27/D/000001']);
      expect(jobs[0]?.status).toBe('completed');
      expect(jobs[0]?.completed_at).not.toBeNull();
      expect(jobs[0]?.locked_by).toBeNull();
    });

    it('WK-02 (REQ-1): should run job queue UP/DOWN DDL statements in exact dependency order', async () => {
      const statements: string[] = [];
      const mockSqlExecutor = {
        async query(text: string) {
          statements.push(text);
        },
      };

      await migrateJobQueueUp(mockSqlExecutor);
      expect(statements[0]).toContain('CREATE SCHEMA IF NOT EXISTS ledger');
      expect(
        statements.some((s) => s.includes('CREATE TABLE IF NOT EXISTS ledger.background_jobs')),
      ).toBe(true);
      expect(
        statements.some((s) => s.includes('CREATE TABLE IF NOT EXISTS ledger.dead_letter_jobs')),
      ).toBe(true);

      const downStatements: string[] = [];
      await migrateJobQueueDown({
        async query(text: string) {
          downStatements.push(text);
        },
      });
      expect(downStatements).toEqual([
        'DROP TABLE IF EXISTS ledger.dead_letter_jobs;',
        'DROP TABLE IF EXISTS ledger.background_jobs;',
      ]);
    });

    it('WK-03 (REQ-6): should report queue-depth metrics and Prometheus exposition output', async () => {
      const { pool } = createMockWorkerPool();
      const baseTime = new Date('2026-12-22T10:00:00.000Z');
      await enqueueJob(pool, {
        jobType: 'email_send',
        runAt: new Date(baseTime.getTime() - 45_000),
      });
      const worker = new BackgroundWorker({ executor: pool, workerId: 'worker-metrics-1' });
      const metrics = await getQueueDepthMetrics(pool, baseTime);
      expect(metrics.pending).toBe(1);
      expect(metrics.oldestPendingAgeSeconds).toBe(45);

      const health = buildWorkerHealthPayload({
        queue: metrics,
        worker: worker.getSnapshot(),
        now: baseTime,
      });
      expect(health.status).toBe('healthy');

      const prom = formatPrometheusWorkerMetrics(health);
      expect(prom).toContain('eedhal_worker_queue_pending 1');
      expect(prom).toContain('eedhal_worker_queue_oldest_pending_age_seconds 45');
      expect(prom).toContain('worker_id="worker-metrics-1"');
    });

    it('WK-04 (REQ-6): should serve GET /api/worker/health metrics and handle DB failure cleanly', async () => {
      const { pool } = createMockWorkerPool();
      await enqueueJob(pool, { jobType: 'social_sync' });

      const jsonResponse = await handleWorkerHealthGet(
        new Request('http://localhost:3000/api/worker/health'),
        { executor: pool, now: () => new Date('2026-12-22T10:00:00.000Z') },
      );
      expect(jsonResponse.status).toBe(200);
      const body = (await jsonResponse.json()) as { ok: boolean; queue: { pending: number } };
      expect(body.ok).toBe(true);
      expect(body.queue.pending).toBe(1);

      const promResponse = await handleWorkerHealthGet(
        new Request('http://localhost:3000/api/worker/health?format=prom'),
        { executor: pool },
      );
      expect(promResponse.status).toBe(200);
      expect(promResponse.headers.get('content-type')).toContain('text/plain');

      const broken = createMockWorkerPool({ failAllQueries: true });
      const errResponse = await handleWorkerHealthGet(
        new Request('http://localhost:3000/api/worker/health'),
        { executor: broken.pool },
      );
      expect(errResponse.status).toBe(503);
      const errBody = (await errResponse.json()) as { ok: boolean; error: string };
      expect(errBody.ok).toBe(false);
      expect(errBody.error).toContain('[REDACTED_POSTGRES_URL]');

      const server = createWorkerHttpServer({ executor: pool });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      try {
        const address = server.address();
        const port = typeof address === 'object' && address ? address.port : 0;
        const liveRes = await fetch(`http://127.0.0.1:${port}/health`);
        expect(liveRes.status).toBe(200);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });

  describe('edge cases & concurrency', () => {
    it('WK-05 (REQ-2): should emit atomic CTE claim SQL with FOR UPDATE SKIP LOCKED', () => {
      expect(CLAIM_NEXT_JOB_SQL).toContain('FOR UPDATE SKIP LOCKED');
      expect(CLAIM_NEXT_JOB_SQL).toContain('ORDER BY priority ASC, run_at ASC, created_at ASC');
      expect(CLAIM_NEXT_JOB_SQL).toContain('LIMIT 1');
    });

    it('WK-06 (REQ-2): should process 50 jobs across 2 parallel workers with zero duplicates', async () => {
      const { pool, jobs } = createMockWorkerPool();
      for (let i = 1; i <= 50; i += 1) {
        await enqueueJob(pool, {
          jobType: 'batch_item',
          payload: { index: i },
        });
      }

      const seen: number[] = [];
      const makeWorker = (id: string) =>
        new BackgroundWorker({ executor: pool, workerId: id, concurrency: 4 }).registerHandler<{
          index: number;
        }>('batch_item', async (job) => {
          await new Promise((resolve) => setTimeout(resolve, 1));
          seen.push(job.payload.index);
        });

      const workerA = makeWorker('worker-a');
      const workerB = makeWorker('worker-b');

      const [resA, resB] = await Promise.all([workerA.drainAll(), workerB.drainAll()]);
      expect(resA.completed + resB.completed).toBe(50);
      expect(seen).toHaveLength(50);
      expect(new Set(seen).size).toBe(50);
      expect(jobs.every((j) => j.status === 'completed')).toBe(true);
    });

    it('WK-07 (REQ-1): should deduplicate enqueueJob calls sharing an idempotencyKey', async () => {
      const { pool, jobs } = createMockWorkerPool();
      const first = await enqueueJob(pool, {
        jobType: 'whatsapp_send',
        idempotencyKey: 'receipt:EET/2026-27/D/000042',
        payload: { donorId: 'd-42' },
      });
      const second = await enqueueJob(pool, {
        jobType: 'whatsapp_send',
        idempotencyKey: 'receipt:EET/2026-27/D/000042',
        payload: { donorId: 'd-42' },
      });

      expect(second.id).toBe(first.id);
      expect(jobs).toHaveLength(1);
    });

    it('WK-08 (REQ-7): should drain in-flight jobs on SIGTERM/stop without claiming new work', async () => {
      const { pool, jobs } = createMockWorkerPool();
      await enqueueJob(pool, { jobType: 'slow_pdf', payload: { seq: 1 } });
      await enqueueJob(pool, { jobType: 'slow_pdf', payload: { seq: 2 } });

      let releaseInFlight!: () => void;
      const inFlightGate = new Promise<void>((resolve) => {
        releaseInFlight = resolve;
      });
      let notifyStarted!: () => void;
      const started = new Promise<void>((resolve) => {
        notifyStarted = resolve;
      });

      const worker = new BackgroundWorker({
        executor: pool,
        workerId: 'worker-drain',
        concurrency: 1,
        pollIntervalMs: 10,
      });
      worker.registerHandler('slow_pdf', async () => {
        notifyStarted();
        await inFlightGate;
      });

      worker.start();
      await started;

      const stopPromise = worker.stop(5_000);
      expect(worker.getSnapshot().stopping).toBe(true);
      expect(worker.getSnapshot().inFlightCount).toBe(1);

      releaseInFlight();
      const drainResult = await stopPromise;

      expect(drainResult).toEqual({
        drainedGracefully: true,
        completedBeforeExit: 1,
        timedOutJobs: 0,
      });
      expect(jobs.filter((j) => j.status === 'completed')).toHaveLength(1);
      expect(jobs.filter((j) => j.status === 'pending')).toHaveLength(1);
    });
  });

  describe('error cases & dead-letter queue', () => {
    it('WK-09 (REQ-4): should schedule retries at 1m, 5m, 30m, 6h backoff intervals on transient errors', async () => {
      expect(DEFAULT_BACKOFF_SCHEDULE_MS).toEqual([60_000, 300_000, 1_800_000, 21_600_000]);
      expect(computeNextRetryDelayMs(1)).toBe(60_000);
      expect(computeNextRetryDelayMs(2)).toBe(300_000);
      expect(computeNextRetryDelayMs(3)).toBe(1_800_000);
      expect(computeNextRetryDelayMs(4)).toBe(21_600_000);
      expect(sanitizeJobError('Failed connecting postgres://u:p@host/db')).toContain(
        '[REDACTED_POSTGRES_URL]',
      );

      const { pool } = createMockWorkerPool();
      const t0 = new Date('2026-12-22T12:00:00.000Z');
      await enqueueJob(pool, {
        jobType: 'email_send',
        maxAttempts: 5,
        runAt: t0,
      });

      const expectedDelays = [60_000, 300_000, 1_800_000, 21_600_000];
      let cursorMs = t0.getTime();

      for (const expectedDelay of expectedDelays) {
        const claimed = await claimNextJob(pool, 'worker-retry', new Date(cursorMs));
        expect(claimed).not.toBeNull();
        const failure = await failOrDeadLetterJob(pool, {
          job: claimed!,
          workerId: 'worker-retry',
          error: new Error('Transient SES 503'),
          now: new Date(cursorMs),
        });
        expect(failure.outcome).toBe('retry');
        expect(failure.delayMs).toBe(expectedDelay);
        expect(new Date(failure.job.runAt).getTime()).toBe(cursorMs + expectedDelay);
        cursorMs += expectedDelay;
      }
    });

    it('WK-10 (REQ-5): should move exhausted jobs to ledger.dead_letter_jobs after maxAttempts', async () => {
      const { pool, deadLetters } = createMockWorkerPool();
      const t0 = new Date('2026-12-22T12:00:00.000Z');
      await enqueueJob(pool, {
        jobType: 'whatsapp_send',
        maxAttempts: 2,
        backoffMsSchedule: [1_000],
        runAt: t0,
      });

      const firstClaim = await claimNextJob(pool, 'worker-dlq', t0);
      const firstFail = await failOrDeadLetterJob(pool, {
        job: firstClaim!,
        workerId: 'worker-dlq',
        error: new Error('Attempt 1 failed'),
        now: t0,
      });
      expect(firstFail.outcome).toBe('retry');

      const t1 = new Date(t0.getTime() + 1_000);
      const secondClaim = await claimNextJob(pool, 'worker-dlq', t1);
      const secondFail = await failOrDeadLetterJob(pool, {
        job: secondClaim!,
        workerId: 'worker-dlq',
        error: new Error('Attempt 2 exhausted'),
        now: t1,
      });

      expect(secondFail.outcome).toBe('dead_letter');
      expect(secondFail.job.status).toBe('dead_letter');
      expect(secondFail.deadLetter?.resolutionStatus).toBe('unresolved');
      expect(deadLetters).toHaveLength(1);
    });

    it('WK-11 (REQ-5): should enforce MFA + RBAC on /api/admin/dead-letter-jobs and log SETTINGS_EDIT audit events', async () => {
      const { pool, jobs, auditInserts } = createMockWorkerPool();
      const t0 = new Date('2026-12-22T12:00:00.000Z');
      await enqueueJob(pool, { jobType: 'pdf_receipt', maxAttempts: 1, runAt: t0 });
      const claimed = await claimNextJob(pool, 'worker-admin', t0);
      const failed = await failOrDeadLetterJob(pool, {
        job: claimed!,
        workerId: 'worker-admin',
        error: new Error('Font load failure'),
        now: t0,
      });
      const deadLetterId = failed.deadLetter!.id;

      // Content lacks `settings` read/update permissions for DLQ inspection/mutation
      const contentRes = await handleDeadLetterGet(
        new Request('http://localhost:3000/api/admin/dead-letter-jobs'),
        {
          executor: pool,
          verifySession: async () => makeStaffSession('Content'),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(contentRes.status).toBe(200); // Content has settings: ['read']

      const contentMutate = await handleDeadLetterPost(
        new Request('http://localhost:3000/api/admin/dead-letter-jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deadLetterId, action: 'requeue' }),
        }),
        {
          executor: pool,
          verifySession: async () => makeStaffSession('Content'),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(contentMutate.status).toBe(403);

      // Accounts lacks `settings` read/update permissions altogether
      const accountsRes = await handleDeadLetterGet(
        new Request('http://localhost:3000/api/admin/dead-letter-jobs'),
        {
          executor: pool,
          verifySession: async () => makeStaffSession('Accounts'),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(accountsRes.status).toBe(403);

      // Unverified MFA rejected with 403
      const unverifiedRes = await handleDeadLetterPost(
        new Request('http://localhost:3000/api/admin/dead-letter-jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deadLetterId, action: 'requeue' }),
        }),
        {
          executor: pool,
          verifySession: async () => ({
            ...makeStaffSession('Administrator'),
            mfaVerified: false,
          }),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(unverifiedRes.status).toBe(403);

      // Administrator requeues dead-letter entry and logs SETTINGS_EDIT
      const adminRequeue = await handleDeadLetterPost(
        new Request('http://localhost:3000/api/admin/dead-letter-jobs', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '198.51.100.77',
          },
          body: JSON.stringify({
            deadLetterId,
            action: 'requeue',
            note: 'Requeued after Chromium warm restart',
          }),
        }),
        {
          executor: pool,
          verifySession: async () => makeStaffSession('Administrator'),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(adminRequeue.status).toBe(200);
      expect(jobs[0]?.status).toBe('pending');
      expect(jobs[0]?.attempts).toBe(0);
      expect(auditInserts).toHaveLength(1);
      expect(auditInserts[0]?.values?.[2]).toBe('SETTINGS_EDIT');

      const unresolvedAfter = await listDeadLetterJobs(pool, { status: 'unresolved' });
      expect(unresolvedAfter).toHaveLength(0);

      // Confirm completeJob works cleanly after requeue
      const reclaimed = await claimNextJob(pool, 'worker-reclaimed');
      const completed = await completeJob(pool, reclaimed!.id, 'worker-reclaimed');
      expect(completed?.status).toBe('completed');
    });

    it('WK-12 (REQ-8): should run live PostgreSQL FOR UPDATE SKIP LOCKED check when TEST_DATABASE_URL is set', async () => {
      const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
      if (!testDbUrl) {
        expect(testDbUrl).toBeUndefined();
        return;
      }

      const { Pool } = await import('pg');
      const pool = new Pool({ connectionString: testDbUrl });
      try {
        await migrateJobQueueUp(pool);
        const enqueued = await enqueueJob(pool, {
          jobType: 'live_pg_smoke',
          payload: { ok: true },
        });
        const claimed = await claimNextJob(pool, 'live-test-worker');
        expect(claimed?.id).toBe(enqueued.id);
        const completed = await completeJob(pool, enqueued.id, 'live-test-worker');
        expect(completed?.status).toBe('completed');
      } finally {
        await pool.end();
      }
    });
  });
});

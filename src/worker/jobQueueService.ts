import type {
  LedgerExecutor,
  LedgerPoolLike,
  LedgerQueryClient,
  QueryResultRow,
} from '@/db/ledgerService';
import {
  assertNonEmptyJobType,
  assertValidMaxAttempts,
  assertValidPriority,
  type BackgroundJobRecord,
  type DeadLetterJobRecord,
  type DeadLetterResolutionStatus,
  type EnqueueJobInput,
  JobQueueValidationError,
} from '@/db/jobQueueTypes';
import type { QueueDepthSnapshot } from './metrics';
import {
  DEFAULT_MAX_ATTEMPTS,
  evaluateJobFailure,
  normalizeBackoffSchedule,
} from './retryPolicy';

export const CLAIM_NEXT_JOB_SQL = `WITH next_job AS (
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
  j.id,
  j.job_type,
  j.payload,
  j.idempotency_key,
  j.status,
  j.priority,
  j.attempts,
  j.max_attempts,
  j.backoff_ms_schedule,
  j.run_at,
  j.locked_at,
  j.locked_by,
  j.last_error,
  j.completed_at,
  j.dead_lettered_at,
  j.created_at,
  j.updated_at;`;

const JOB_SELECT_COLUMNS = `
  id,
  job_type,
  payload,
  idempotency_key,
  status,
  priority,
  attempts,
  max_attempts,
  backoff_ms_schedule,
  run_at,
  locked_at,
  locked_by,
  last_error,
  completed_at,
  dead_lettered_at,
  created_at,
  updated_at
`;

const DEAD_LETTER_SELECT_COLUMNS = `
  id,
  job_id,
  job_type,
  payload,
  attempts,
  max_attempts,
  last_error,
  failed_at,
  resolution_status,
  resolved_by,
  resolved_at,
  resolution_note
`;

export interface FailOrDeadLetterInput {
  job: Pick<
    BackgroundJobRecord,
    'id' | 'jobType' | 'payload' | 'attempts' | 'maxAttempts' | 'backoffMsSchedule'
  >;
  workerId: string;
  error: unknown;
  now?: Date;
}

export interface FailOrDeadLetterResult {
  outcome: 'retry' | 'dead_letter';
  job: BackgroundJobRecord;
  deadLetter?: DeadLetterJobRecord;
  delayMs?: number;
}

export interface ListDeadLetterOptions {
  status?: DeadLetterResolutionStatus | 'all';
  limit?: number;
}

export interface ResolveDeadLetterInput {
  deadLetterId: string;
  resolvedBy: string;
  note?: string;
  now?: Date;
}

function isPoolLike(executor: LedgerExecutor): executor is LedgerPoolLike {
  return (
    'connect' in executor &&
    typeof (executor as LedgerPoolLike).connect === 'function'
  );
}

async function withTransaction<T>(
  executor: LedgerExecutor,
  fn: (client: LedgerQueryClient) => Promise<T>,
): Promise<T> {
  if (!isPoolLike(executor)) {
    return fn(executor);
  }

  const client = await executor.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

function assertNonEmptyId(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new JobQueueValidationError(`${fieldName} is required`);
  }
  return trimmed;
}

function parseJsonObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

function parseBackoffArray(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return normalizeBackoffSchedule(raw as number[]);
  }
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return normalizeBackoffSchedule(parsed as number[]);
      }
    } catch {
      return normalizeBackoffSchedule(undefined);
    }
  }
  return normalizeBackoffSchedule(undefined);
}

function mapBackgroundJobRow(row: QueryResultRow): BackgroundJobRecord {
  const toNullableDate = (val: unknown): Date | string | null =>
    val === null || val === undefined ? null : (val as Date | string);

  return {
    id: String(row.id),
    jobType: String(row.job_type ?? row.jobType ?? ''),
    payload: parseJsonObject(row.payload),
    idempotencyKey:
      row.idempotency_key !== undefined && row.idempotency_key !== null
        ? String(row.idempotency_key)
        : row.idempotencyKey !== undefined && row.idempotencyKey !== null
          ? String(row.idempotencyKey)
          : null,
    status: String(row.status) as BackgroundJobRecord['status'],
    priority: Number(row.priority ?? 100),
    attempts: Number(row.attempts ?? 0),
    maxAttempts: Number(row.max_attempts ?? row.maxAttempts ?? DEFAULT_MAX_ATTEMPTS),
    backoffMsSchedule: parseBackoffArray(
      row.backoff_ms_schedule ?? row.backoffMsSchedule,
    ),
    runAt: (row.run_at ?? row.runAt) as Date | string,
    lockedAt: toNullableDate(row.locked_at ?? row.lockedAt),
    lockedBy:
      row.locked_by !== undefined && row.locked_by !== null
        ? String(row.locked_by)
        : row.lockedBy !== undefined && row.lockedBy !== null
          ? String(row.lockedBy)
          : null,
    lastError:
      row.last_error !== undefined && row.last_error !== null
        ? String(row.last_error)
        : row.lastError !== undefined && row.lastError !== null
          ? String(row.lastError)
          : null,
    completedAt: toNullableDate(row.completed_at ?? row.completedAt),
    deadLetteredAt: toNullableDate(row.dead_lettered_at ?? row.deadLetteredAt),
    createdAt: (row.created_at ?? row.createdAt) as Date | string,
    updatedAt: (row.updated_at ?? row.updatedAt) as Date | string,
  };
}

function mapDeadLetterRow(row: QueryResultRow): DeadLetterJobRecord {
  const toNullableDate = (val: unknown): Date | string | null =>
    val === null || val === undefined ? null : (val as Date | string);

  return {
    id: String(row.id),
    jobId: String(row.job_id ?? row.jobId),
    jobType: String(row.job_type ?? row.jobType),
    payload: parseJsonObject(row.payload),
    attempts: Number(row.attempts ?? 1),
    maxAttempts: Number(row.max_attempts ?? row.maxAttempts ?? DEFAULT_MAX_ATTEMPTS),
    lastError: String(row.last_error ?? row.lastError ?? ''),
    failedAt: (row.failed_at ?? row.failedAt) as Date | string,
    resolutionStatus: String(
      row.resolution_status ?? row.resolutionStatus ?? 'unresolved',
    ) as DeadLetterResolutionStatus,
    resolvedBy:
      row.resolved_by !== undefined && row.resolved_by !== null
        ? String(row.resolved_by)
        : row.resolvedBy !== undefined && row.resolvedBy !== null
          ? String(row.resolvedBy)
          : null,
    resolvedAt: toNullableDate(row.resolved_at ?? row.resolvedAt),
    resolutionNote:
      row.resolution_note !== undefined && row.resolution_note !== null
        ? String(row.resolution_note)
        : row.resolutionNote !== undefined && row.resolutionNote !== null
          ? String(row.resolutionNote)
          : null,
  };
}

/**
 * Enqueues a background job, respecting optional `idempotencyKey` deduplication.
 */
export async function enqueueJob(
  executor: LedgerExecutor,
  input: EnqueueJobInput,
): Promise<BackgroundJobRecord> {
  const jobType = assertNonEmptyJobType(input.jobType);
  const priority = assertValidPriority(input.priority ?? 100);
  const maxAttempts = assertValidMaxAttempts(
    input.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
  );
  const schedule = normalizeBackoffSchedule(input.backoffMsSchedule);
  const payload = input.payload ? { ...input.payload } : {};
  const idempotencyKey = input.idempotencyKey?.trim() || null;

  const runAtDate =
    input.runAt instanceof Date
      ? input.runAt
      : typeof input.runAt === 'string'
        ? new Date(input.runAt)
        : new Date();
  if (Number.isNaN(runAtDate.getTime())) {
    throw new JobQueueValidationError('runAt must be a valid date');
  }
  const runAtIso = runAtDate.toISOString();

  const insertColumns = `(job_type, payload, idempotency_key, status, priority, attempts, max_attempts, backoff_ms_schedule, run_at)`;
  const values = [
    jobType,
    JSON.stringify(payload),
    idempotencyKey,
    'pending',
    priority,
    0,
    maxAttempts,
    JSON.stringify(schedule),
    runAtIso,
  ] as const;

  if (idempotencyKey) {
    const insertResult = await executor.query(
      `INSERT INTO ledger.background_jobs ${insertColumns}
       VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, $8::jsonb, $9::timestamptz)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING ${JOB_SELECT_COLUMNS};`,
      values,
    );
    const insertedRow = insertResult.rows[0];
    if (insertedRow) {
      return mapBackgroundJobRow(insertedRow);
    }

    const existingResult = await executor.query(
      `SELECT ${JOB_SELECT_COLUMNS}
       FROM ledger.background_jobs
       WHERE idempotency_key = $1
       LIMIT 1;`,
      [idempotencyKey],
    );
    const existingRow = existingResult.rows[0];
    if (!existingRow) {
      throw new Error(
        `Failed to load deduplicated job for idempotencyKey=${idempotencyKey}`,
      );
    }
    return mapBackgroundJobRow(existingRow);
  }

  const result = await executor.query(
    `INSERT INTO ledger.background_jobs ${insertColumns}
     VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, $8::jsonb, $9::timestamptz)
     RETURNING ${JOB_SELECT_COLUMNS};`,
    values,
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Failed to insert background job row');
  }
  return mapBackgroundJobRow(row);
}

/**
 * Atomically claims one ready job using `FOR UPDATE SKIP LOCKED` so parallel workers never overlap.
 */
export async function claimNextJob(
  executor: LedgerExecutor,
  workerId: string,
  now: Date = new Date(),
): Promise<BackgroundJobRecord | null> {
  const cleanWorkerId = assertNonEmptyId(workerId, 'workerId');
  const result = await executor.query(CLAIM_NEXT_JOB_SQL, [
    now.toISOString(),
    cleanWorkerId,
  ]);
  const row = result.rows[0];
  return row ? mapBackgroundJobRow(row) : null;
}

/**
 * Marks a claimed processing job as `completed` and clears lock ownership.
 */
export async function completeJob(
  executor: LedgerExecutor,
  jobId: string,
  workerId: string,
  completedAt: Date = new Date(),
): Promise<BackgroundJobRecord | null> {
  const cleanJobId = assertNonEmptyId(jobId, 'jobId');
  const cleanWorkerId = assertNonEmptyId(workerId, 'workerId');
  const completedIso = completedAt.toISOString();

  const result = await executor.query(
    `UPDATE ledger.background_jobs
     SET
       status = 'completed',
       completed_at = $3::timestamptz,
       locked_at = NULL,
       locked_by = NULL,
       updated_at = $3::timestamptz
     WHERE id = $1
       AND status = 'processing'
       AND locked_by = $2
     RETURNING ${JOB_SELECT_COLUMNS};`,
    [cleanJobId, cleanWorkerId, completedIso],
  );
  const row = result.rows[0];
  return row ? mapBackgroundJobRow(row) : null;
}

/**
 * Applies configurable exponential backoff on failure, or atomically escalates
 * exhausted jobs to `ledger.dead_letter_jobs`.
 */
export async function failOrDeadLetterJob(
  executor: LedgerExecutor,
  input: FailOrDeadLetterInput,
): Promise<FailOrDeadLetterResult> {
  const cleanWorkerId = assertNonEmptyId(input.workerId, 'workerId');
  const now = input.now ?? new Date();
  const decision = evaluateJobFailure({
    attempts: input.job.attempts,
    maxAttempts: input.job.maxAttempts,
    backoffMsSchedule: input.job.backoffMsSchedule,
    error: input.error,
    now,
  });

  if (decision.action === 'retry') {
    const nowIso = now.toISOString();
    const result = await executor.query(
      `UPDATE ledger.background_jobs
       SET
         status = 'pending',
         run_at = $3::timestamptz,
         locked_at = NULL,
         locked_by = NULL,
         last_error = $4,
         updated_at = $5::timestamptz
       WHERE id = $1
         AND status = 'processing'
         AND locked_by = $2
       RETURNING ${JOB_SELECT_COLUMNS};`,
      [
        input.job.id,
        cleanWorkerId,
        decision.nextRunAt.toISOString(),
        decision.sanitizedError,
        nowIso,
      ],
    );
    const updatedRow = result.rows[0];
    if (!updatedRow) {
      throw new Error(
        `Unable to reschedule job ${input.job.id} owned by worker ${cleanWorkerId}`,
      );
    }
    return {
      outcome: 'retry',
      job: mapBackgroundJobRow(updatedRow),
      delayMs: decision.delayMs,
    };
  }

  return withTransaction(executor, async (client) => {
    const failedIso = decision.failedAt.toISOString();
    const jobUpdate = await client.query(
      `UPDATE ledger.background_jobs
       SET
         status = 'dead_letter',
         dead_lettered_at = $3::timestamptz,
         locked_at = NULL,
         locked_by = NULL,
         last_error = $4,
         updated_at = $3::timestamptz
       WHERE id = $1
         AND status = 'processing'
         AND locked_by = $2
       RETURNING ${JOB_SELECT_COLUMNS};`,
      [input.job.id, cleanWorkerId, failedIso, decision.sanitizedError],
    );
    const jobRow = jobUpdate.rows[0];
    if (!jobRow) {
      throw new Error(
        `Unable to dead-letter job ${input.job.id} owned by worker ${cleanWorkerId}`,
      );
    }

    const dlqInsert = await client.query(
      `INSERT INTO ledger.dead_letter_jobs (
         job_id,
         job_type,
         payload,
         attempts,
         max_attempts,
         last_error,
         failed_at,
         resolution_status
       )
       VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7::timestamptz, 'unresolved')
       ON CONFLICT (job_id) DO UPDATE SET
         attempts = EXCLUDED.attempts,
         max_attempts = EXCLUDED.max_attempts,
         last_error = EXCLUDED.last_error,
         failed_at = EXCLUDED.failed_at,
         resolution_status = 'unresolved',
         resolved_by = NULL,
         resolved_at = NULL,
         resolution_note = NULL
       RETURNING ${DEAD_LETTER_SELECT_COLUMNS};`,
      [
        input.job.id,
        input.job.jobType,
        JSON.stringify(input.job.payload ?? {}),
        input.job.attempts,
        input.job.maxAttempts,
        decision.sanitizedError,
        failedIso,
      ],
    );
    const deadLetterRow = dlqInsert.rows[0];
    if (!deadLetterRow) {
      throw new Error(
        `Failed to record dead-letter entry for job ${input.job.id}`,
      );
    }

    return {
      outcome: 'dead_letter',
      job: mapBackgroundJobRow(jobRow),
      deadLetter: mapDeadLetterRow(deadLetterRow),
    };
  });
}

/**
 * Returns real-time PostgreSQL queue depth, oldest pending age, and active worker counts.
 */
export async function getQueueDepthMetrics(
  executor: LedgerExecutor,
  now: Date = new Date(),
): Promise<QueueDepthSnapshot> {
  const nowIso = now.toISOString();
  const jobStats = await executor.query(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
       COUNT(*) FILTER (WHERE status = 'processing')::int AS processing,
       COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
       COUNT(*) FILTER (WHERE status = 'dead_letter')::int AS dead_letter,
       COUNT(DISTINCT locked_by) FILTER (WHERE status = 'processing')::int AS active_workers,
       COALESCE(
         GREATEST(
           0,
           EXTRACT(EPOCH FROM ($1::timestamptz - MIN(run_at) FILTER (WHERE status = 'pending')))
         ),
         0
       ) AS oldest_pending_age_seconds
     FROM ledger.background_jobs;`,
    [nowIso],
  );

  const dlqStats = await executor.query(
    `SELECT COUNT(*) FILTER (WHERE resolution_status = 'unresolved')::int AS unresolved_dead_letters
     FROM ledger.dead_letter_jobs;`,
  );

  const jobRow = jobStats.rows[0] ?? {};
  const dlqRow = dlqStats.rows[0] ?? {};

  return {
    pending: Number(jobRow.pending ?? 0),
    processing: Number(jobRow.processing ?? 0),
    completed: Number(jobRow.completed ?? 0),
    deadLetter: Number(jobRow.dead_letter ?? jobRow.deadLetter ?? 0),
    unresolvedDeadLetters: Number(
      dlqRow.unresolved_dead_letters ?? dlqRow.unresolvedDeadLetters ?? 0,
    ),
    oldestPendingAgeSeconds: Number(
      jobRow.oldest_pending_age_seconds ?? jobRow.oldestPendingAgeSeconds ?? 0,
    ),
    activeWorkers: Number(jobRow.active_workers ?? jobRow.activeWorkers ?? 0),
    collectedAt: nowIso,
  };
}

/**
 * Lists dead-letter queue entries for staff inspection.
 */
export async function listDeadLetterJobs(
  executor: LedgerExecutor,
  options: ListDeadLetterOptions = {},
): Promise<DeadLetterJobRecord[]> {
  const statusFilter = options.status ?? 'unresolved';
  const rawLimit = options.limit ?? 50;
  const limit = Math.min(200, Math.max(1, Math.trunc(rawLimit)));

  if (statusFilter === 'all') {
    const result = await executor.query(
      `SELECT ${DEAD_LETTER_SELECT_COLUMNS}
       FROM ledger.dead_letter_jobs
       ORDER BY failed_at DESC
       LIMIT $1;`,
      [limit],
    );
    return result.rows.map(mapDeadLetterRow);
  }

  const result = await executor.query(
    `SELECT ${DEAD_LETTER_SELECT_COLUMNS}
     FROM ledger.dead_letter_jobs
     WHERE resolution_status = $1
     ORDER BY failed_at DESC
     LIMIT $2;`,
    [statusFilter, limit],
  );
  return result.rows.map(mapDeadLetterRow);
}

/**
 * Marks a dead-letter entry `requeued` and resets the underlying job to `pending`.
 */
export async function requeueDeadLetterJob(
  executor: LedgerExecutor,
  input: ResolveDeadLetterInput,
): Promise<{ deadLetter: DeadLetterJobRecord; job: BackgroundJobRecord }> {
  const deadLetterId = assertNonEmptyId(input.deadLetterId, 'deadLetterId');
  const resolvedBy = assertNonEmptyId(input.resolvedBy, 'resolvedBy');
  const note = input.note?.trim() || 'Requeued by staff';
  const nowIso = (input.now ?? new Date()).toISOString();

  return withTransaction(executor, async (client) => {
    const dlqUpdate = await client.query(
      `UPDATE ledger.dead_letter_jobs
       SET
         resolution_status = 'requeued',
         resolved_by = $2,
         resolved_at = $3::timestamptz,
         resolution_note = $4
       WHERE id = $1
       RETURNING ${DEAD_LETTER_SELECT_COLUMNS};`,
      [deadLetterId, resolvedBy, nowIso, note],
    );
    const deadLetterRow = dlqUpdate.rows[0];
    if (!deadLetterRow) {
      throw new JobQueueValidationError(
        `Dead-letter job not found: ${deadLetterId}`,
      );
    }
    const deadLetter = mapDeadLetterRow(deadLetterRow);

    const jobUpdate = await client.query(
      `UPDATE ledger.background_jobs
       SET
         status = 'pending',
         attempts = 0,
         run_at = $2::timestamptz,
         locked_at = NULL,
         locked_by = NULL,
         dead_lettered_at = NULL,
         last_error = NULL,
         updated_at = $2::timestamptz
       WHERE id = $1
       RETURNING ${JOB_SELECT_COLUMNS};`,
      [deadLetter.jobId, nowIso],
    );
    const jobRow = jobUpdate.rows[0];
    if (!jobRow) {
      throw new Error(`Referenced background job not found: ${deadLetter.jobId}`);
    }

    return {
      deadLetter,
      job: mapBackgroundJobRow(jobRow),
    };
  });
}

/**
 * Dismisses a dead-letter entry without re-running the failed job.
 */
export async function dismissDeadLetterJob(
  executor: LedgerExecutor,
  input: ResolveDeadLetterInput,
): Promise<DeadLetterJobRecord> {
  const deadLetterId = assertNonEmptyId(input.deadLetterId, 'deadLetterId');
  const resolvedBy = assertNonEmptyId(input.resolvedBy, 'resolvedBy');
  const note = input.note?.trim() || 'Dismissed by staff';
  const nowIso = (input.now ?? new Date()).toISOString();

  const result = await executor.query(
    `UPDATE ledger.dead_letter_jobs
     SET
       resolution_status = 'dismissed',
       resolved_by = $2,
       resolved_at = $3::timestamptz,
       resolution_note = $4
     WHERE id = $1
     RETURNING ${DEAD_LETTER_SELECT_COLUMNS};`,
    [deadLetterId, resolvedBy, nowIso, note],
  );
  const row = result.rows[0];
  if (!row) {
    throw new JobQueueValidationError(`Dead-letter job not found: ${deadLetterId}`);
  }
  return mapDeadLetterRow(row);
}

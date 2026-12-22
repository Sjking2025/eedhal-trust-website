export const JOB_STATUSES = [
  'pending',
  'processing',
  'completed',
  'dead_letter',
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export const DEAD_LETTER_RESOLUTION_STATUSES = [
  'unresolved',
  'requeued',
  'dismissed',
] as const;

export type DeadLetterResolutionStatus =
  (typeof DEAD_LETTER_RESOLUTION_STATUSES)[number];

export interface BackgroundJobRecord {
  id: string;
  jobType: string;
  payload: Record<string, unknown>;
  idempotencyKey: string | null;
  status: JobStatus;
  priority: number;
  attempts: number;
  maxAttempts: number;
  backoffMsSchedule: number[];
  runAt: Date | string;
  lockedAt: Date | string | null;
  lockedBy: string | null;
  lastError: string | null;
  completedAt: Date | string | null;
  deadLetteredAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface DeadLetterJobRecord {
  id: string;
  jobId: string;
  jobType: string;
  payload: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
  lastError: string;
  failedAt: Date | string;
  resolutionStatus: DeadLetterResolutionStatus;
  resolvedBy: string | null;
  resolvedAt: Date | string | null;
  resolutionNote: string | null;
}

export interface EnqueueJobInput {
  jobType: string;
  payload?: Record<string, unknown>;
  idempotencyKey?: string;
  priority?: number;
  maxAttempts?: number;
  backoffMsSchedule?: readonly number[];
  runAt?: Date | string;
}

export interface QueueDepthMetrics {
  pending: number;
  processing: number;
  completed: number;
  deadLetter: number;
  unresolvedDeadLetters: number;
  oldestPendingAgeSeconds: number | null;
  activeWorkers: number;
}

export class JobQueueValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JobQueueValidationError';
  }
}

const MAX_JOB_TYPE_LENGTH = 64;
const MIN_MAX_ATTEMPTS = 1;
const MAX_MAX_ATTEMPTS = 20;
const MIN_PRIORITY = 0;
const MAX_PRIORITY = 1000;

/**
 * Validates and trims a job type identifier (`1..64` non-whitespace characters).
 */
export function assertNonEmptyJobType(jobType: unknown): string {
  if (typeof jobType !== 'string') {
    throw new JobQueueValidationError('jobType must be a non-empty string');
  }
  const trimmed = jobType.trim();
  if (!trimmed) {
    throw new JobQueueValidationError('jobType must not be empty');
  }
  if (trimmed.length > MAX_JOB_TYPE_LENGTH) {
    throw new JobQueueValidationError(
      `jobType must not exceed ${MAX_JOB_TYPE_LENGTH} characters`,
    );
  }
  return trimmed;
}

/**
 * Validates that `maxAttempts` is an integer within `[1, 20]`.
 */
export function assertValidMaxAttempts(maxAttempts: unknown): number {
  if (
    typeof maxAttempts !== 'number' ||
    !Number.isInteger(maxAttempts) ||
    maxAttempts < MIN_MAX_ATTEMPTS ||
    maxAttempts > MAX_MAX_ATTEMPTS
  ) {
    throw new JobQueueValidationError(
      `maxAttempts must be an integer between ${MIN_MAX_ATTEMPTS} and ${MAX_MAX_ATTEMPTS}`,
    );
  }
  return maxAttempts;
}

/**
 * Validates that `priority` is an integer within `[0, 1000]` (lower claims earlier).
 */
export function assertValidPriority(priority: unknown): number {
  if (
    typeof priority !== 'number' ||
    !Number.isInteger(priority) ||
    priority < MIN_PRIORITY ||
    priority > MAX_PRIORITY
  ) {
    throw new JobQueueValidationError(
      `priority must be an integer between ${MIN_PRIORITY} and ${MAX_PRIORITY}`,
    );
  }
  return priority;
}

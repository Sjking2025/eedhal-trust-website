export const DEFAULT_BACKOFF_SCHEDULE_MS: readonly number[] = [
  60_000,
  300_000,
  1_800_000,
  21_600_000,
];

export const DEFAULT_MAX_ATTEMPTS = 5;

export const MAX_ERROR_LENGTH = 2000;

export const DEFAULT_ERROR_MESSAGE = 'Unknown job execution error';

export type RetryDecision =
  | {
      action: 'retry';
      nextAttempts: number;
      delayMs: number;
      nextRunAt: Date;
      sanitizedError: string;
    }
  | {
      action: 'dead_letter';
      nextAttempts: number;
      failedAt: Date;
      sanitizedError: string;
    };

export interface EvaluateJobFailureParams {
  attempts: number;
  maxAttempts: number;
  backoffMsSchedule?: readonly number[] | null;
  error: unknown;
  now?: Date;
}

const POSTGRES_URI_REGEX = /postgres(?:ql)?:\/\/[^\s'"`<>)]+/gi;

/**
 * Validates that a backoff schedule contains only positive finite integers (> 0),
 * falling back to a fresh copy of `DEFAULT_BACKOFF_SCHEDULE_MS` otherwise.
 */
export function normalizeBackoffSchedule(
  schedule?: readonly number[] | null,
): number[] {
  if (!Array.isArray(schedule) || schedule.length === 0) {
    return [...DEFAULT_BACKOFF_SCHEDULE_MS];
  }

  const allValid = schedule.every(
    (ms) =>
      typeof ms === 'number' &&
      Number.isFinite(ms) &&
      Number.isInteger(ms) &&
      ms > 0,
  );

  return allValid ? [...schedule] : [...DEFAULT_BACKOFF_SCHEDULE_MS];
}

/**
 * Computes the next retry delay in milliseconds for a 1-based failed `attemptNumber`,
 * clamping to the first or last entry of the normalized backoff schedule.
 */
export function computeNextRetryDelayMs(
  attemptNumber: number,
  schedule?: readonly number[] | null,
): number {
  const normalized = normalizeBackoffSchedule(schedule);
  const safeAttempt = Number.isFinite(attemptNumber)
    ? Math.trunc(attemptNumber)
    : 1;
  const index = Math.min(Math.max(0, safeAttempt - 1), normalized.length - 1);
  return normalized[index] ?? DEFAULT_BACKOFF_SCHEDULE_MS[0] ?? 60_000;
}

function extractRawErrorMessage(error: unknown): string {
  if (error === null || error === undefined) {
    return '';
  }

  if (typeof error === 'string') {
    return error;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'object') {
    if (
      'message' in error &&
      typeof (error as { message?: unknown }).message === 'string'
    ) {
      return (error as { message: string }).message;
    }

    try {
      const serialized = JSON.stringify(error);
      if (typeof serialized === 'string') {
        return serialized;
      }
    } catch {
      // Fall through to String(error) if serialization fails (e.g., circular refs).
    }
  }

  try {
    return String(error);
  } catch {
    return '';
  }
}

/**
 * Safely extracts an error message, redacts PostgreSQL connection URIs,
 * falls back to `'Unknown job execution error'` when blank, and truncates to `maxLength`.
 */
export function sanitizeJobError(
  error: unknown,
  maxLength: number = MAX_ERROR_LENGTH,
): string {
  const limit =
    typeof maxLength === 'number' && Number.isFinite(maxLength) && maxLength > 0
      ? Math.floor(maxLength)
      : MAX_ERROR_LENGTH;

  const raw = extractRawErrorMessage(error);
  const redacted = raw.replace(POSTGRES_URI_REGEX, '[REDACTED_POSTGRES_URL]').trim();
  const normalized = redacted.length > 0 ? redacted : DEFAULT_ERROR_MESSAGE;

  return normalized.length > limit ? normalized.slice(0, limit) : normalized;
}

/**
 * Evaluates whether a failed job execution should be scheduled for retry with backoff
 * or moved permanently into the dead-letter queue.
 */
export function evaluateJobFailure(
  params: EvaluateJobFailureParams,
): RetryDecision {
  const now = params.now ?? new Date();
  const sanitizedError = sanitizeJobError(params.error);
  const nextAttempts = Number.isFinite(params.attempts)
    ? Math.max(0, Math.trunc(params.attempts))
    : 0;
  const maxAttempts = Number.isFinite(params.maxAttempts)
    ? Math.max(1, Math.trunc(params.maxAttempts))
    : DEFAULT_MAX_ATTEMPTS;

  if (nextAttempts >= maxAttempts) {
    return {
      action: 'dead_letter',
      nextAttempts,
      failedAt: new Date(now.getTime()),
      sanitizedError,
    };
  }

  const delayMs = computeNextRetryDelayMs(
    nextAttempts,
    params.backoffMsSchedule,
  );

  return {
    action: 'retry',
    nextAttempts,
    delayMs,
    nextRunAt: new Date(now.getTime() + delayMs),
    sanitizedError,
  };
}

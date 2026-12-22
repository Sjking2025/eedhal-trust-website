export interface QueueDepthSnapshot {
  pending: number;
  processing: number;
  completed: number;
  deadLetter: number;
  unresolvedDeadLetters: number;
  oldestPendingAgeSeconds: number;
  activeWorkers: number;
  collectedAt: string;
}

export interface WorkerRuntimeSnapshot {
  workerId: string;
  running: boolean;
  stopping: boolean;
  concurrency: number;
  inFlightCount: number;
  processedCount: number;
  failedCount: number;
  retriedCount: number;
  deadLetteredCount: number;
  startedAt: string | null;
  lastPollAt: string | null;
}

export interface CombinedWorkerHealth {
  ok: boolean;
  status: 'healthy' | 'draining' | 'degraded';
  timestamp: string;
  queue: QueueDepthSnapshot;
  worker?: WorkerRuntimeSnapshot;
  error?: string;
}

export interface BuildWorkerHealthPayloadParams {
  queue: QueueDepthSnapshot;
  worker?: WorkerRuntimeSnapshot;
  ok?: boolean;
  error?: string;
  now?: Date;
}

/**
 * Builds a structured health payload combining PostgreSQL queue depth metrics
 * with optional in-process worker runtime state.
 */
export function buildWorkerHealthPayload(
  params: BuildWorkerHealthPayloadParams,
): CombinedWorkerHealth {
  const timestamp = (params.now ?? new Date()).toISOString();
  const trimmedError = params.error?.trim();
  const hasError = Boolean(trimmedError);
  const ok = params.ok ?? !hasError;
  const status: CombinedWorkerHealth['status'] = !ok
    ? 'degraded'
    : params.worker?.stopping
      ? 'draining'
      : 'healthy';

  const payload: CombinedWorkerHealth = {
    ok,
    status,
    timestamp,
    queue: params.queue,
  };

  if (params.worker !== undefined) {
    payload.worker = params.worker;
  }

  if (trimmedError) {
    payload.error = trimmedError;
  }

  return payload;
}

function escapePrometheusLabelValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

function formatMetricNumber(value: number): string {
  return Number.isFinite(value) ? String(value) : '0';
}

function pushPrometheusMetric(
  lines: string[],
  name: string,
  help: string,
  type: 'gauge' | 'counter',
  value: number,
  labels?: Record<string, string>,
): void {
  lines.push(`# HELP ${name} ${help}`);
  lines.push(`# TYPE ${name} ${type}`);

  let labelSuffix = '';
  if (labels) {
    const entries = Object.entries(labels);
    if (entries.length > 0) {
      const formattedLabels = entries
        .map(([key, val]) => `${key}="${escapePrometheusLabelValue(val)}"`)
        .join(',');
      labelSuffix = `{${formattedLabels}}`;
    }
  }

  lines.push(`${name}${labelSuffix} ${formatMetricNumber(value)}`);
}

/**
 * Formats a `CombinedWorkerHealth` snapshot into Prometheus text exposition format.
 */
export function formatPrometheusWorkerMetrics(
  health: CombinedWorkerHealth,
): string {
  const lines: string[] = [];

  pushPrometheusMetric(
    lines,
    'eedhal_worker_queue_healthy',
    'Whether the worker queue subsystem is healthy (1 = healthy/draining, 0 = degraded)',
    'gauge',
    health.ok ? 1 : 0,
  );
  pushPrometheusMetric(
    lines,
    'eedhal_worker_queue_pending',
    'Number of pending background jobs awaiting execution',
    'gauge',
    health.queue.pending,
  );
  pushPrometheusMetric(
    lines,
    'eedhal_worker_queue_processing',
    'Number of background jobs currently locked and processing',
    'gauge',
    health.queue.processing,
  );
  pushPrometheusMetric(
    lines,
    'eedhal_worker_queue_completed',
    'Number of completed background jobs recorded in the queue',
    'gauge',
    health.queue.completed,
  );
  pushPrometheusMetric(
    lines,
    'eedhal_worker_queue_dead_letter',
    'Number of background jobs in dead_letter status',
    'gauge',
    health.queue.deadLetter,
  );
  pushPrometheusMetric(
    lines,
    'eedhal_worker_queue_unresolved_dead_letters',
    'Number of unresolved records in the dead-letter queue',
    'gauge',
    health.queue.unresolvedDeadLetters,
  );
  pushPrometheusMetric(
    lines,
    'eedhal_worker_queue_oldest_pending_age_seconds',
    'Age in seconds of the oldest pending job in the queue',
    'gauge',
    health.queue.oldestPendingAgeSeconds,
  );
  pushPrometheusMetric(
    lines,
    'eedhal_worker_queue_active_workers',
    'Number of distinct workers currently holding active job locks',
    'gauge',
    health.queue.activeWorkers,
  );

  if (health.worker) {
    const labels = { worker_id: health.worker.workerId };

    pushPrometheusMetric(
      lines,
      'eedhal_worker_runtime_running',
      'Whether the worker polling loop is currently running (1 = yes, 0 = no)',
      'gauge',
      health.worker.running ? 1 : 0,
      labels,
    );
    pushPrometheusMetric(
      lines,
      'eedhal_worker_runtime_stopping',
      'Whether the worker is draining in-flight jobs prior to shutdown (1 = yes, 0 = no)',
      'gauge',
      health.worker.stopping ? 1 : 0,
      labels,
    );
    pushPrometheusMetric(
      lines,
      'eedhal_worker_runtime_concurrency',
      'Configured maximum concurrent jobs for this worker instance',
      'gauge',
      health.worker.concurrency,
      labels,
    );
    pushPrometheusMetric(
      lines,
      'eedhal_worker_runtime_in_flight',
      'Current number of in-flight jobs executing in this worker',
      'gauge',
      health.worker.inFlightCount,
      labels,
    );
    pushPrometheusMetric(
      lines,
      'eedhal_worker_runtime_processed_total',
      'Total number of jobs processed successfully by this worker',
      'counter',
      health.worker.processedCount,
      labels,
    );
    pushPrometheusMetric(
      lines,
      'eedhal_worker_runtime_failed_total',
      'Total number of job execution failures observed by this worker',
      'counter',
      health.worker.failedCount,
      labels,
    );
    pushPrometheusMetric(
      lines,
      'eedhal_worker_runtime_retried_total',
      'Total number of failed jobs scheduled for retry by this worker',
      'counter',
      health.worker.retriedCount,
      labels,
    );
    pushPrometheusMetric(
      lines,
      'eedhal_worker_runtime_dead_lettered_total',
      'Total number of exhausted jobs moved to the dead-letter queue by this worker',
      'counter',
      health.worker.deadLetteredCount,
      labels,
    );
  }

  return `${lines.join('\n')}\n`;
}

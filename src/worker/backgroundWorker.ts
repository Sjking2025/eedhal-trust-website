import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { BackgroundJobRecord } from '@/db/jobQueueTypes';
import type { LedgerExecutor } from '@/db/ledgerService';
import {
  claimNextJob,
  completeJob,
  failOrDeadLetterJob,
  getQueueDepthMetrics,
} from './jobQueueService';
import {
  buildWorkerHealthPayload,
  formatPrometheusWorkerMetrics,
  type QueueDepthSnapshot,
  type WorkerRuntimeSnapshot,
} from './metrics';

export type JobHandler<TPayload = Record<string, unknown>> = (
  job: BackgroundJobRecord & { payload: TPayload },
  signal?: AbortSignal,
) => Promise<void> | void;

export interface BackgroundWorkerOptions {
  executor: LedgerExecutor;
  workerId?: string;
  concurrency?: number;
  pollIntervalMs?: number;
  shutdownTimeoutMs?: number;
  now?: () => Date;
  onError?: (
    error: unknown,
    context: { phase: 'poll' | 'job'; jobId?: string },
  ) => void;
}

export interface DrainBatchResult {
  claimed: number;
  completed: number;
  retried: number;
  deadLettered: number;
}

export interface GracefulStopResult {
  drainedGracefully: boolean;
  completedBeforeExit: number;
  timedOutJobs: number;
}

function emptyQueueSnapshot(now: Date): QueueDepthSnapshot {
  return {
    pending: 0,
    processing: 0,
    completed: 0,
    deadLetter: 0,
    unresolvedDeadLetters: 0,
    oldestPendingAgeSeconds: 0,
    activeWorkers: 0,
    collectedAt: now.toISOString(),
  };
}

/**
 * Polling PostgreSQL background worker supporting concurrent slot execution,
 * configurable retry backoff / dead-letter escalation, metrics, and graceful `SIGTERM` draining.
 */
export class BackgroundWorker {
  readonly workerId: string;
  private readonly executor: LedgerExecutor;
  private readonly concurrency: number;
  private readonly pollIntervalMs: number;
  private readonly shutdownTimeoutMs: number;
  private readonly now: () => Date;
  private readonly onError?: BackgroundWorkerOptions['onError'];

  private readonly handlers = new Map<string, JobHandler>();
  private readonly inFlightPromises = new Map<string, Promise<void>>();
  private readonly inFlightAbortControllers = new Map<string, AbortController>();

  private running = false;
  private stopping = false;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private loopWakeResolver: (() => void) | null = null;
  private activeDrainPromise: Promise<GracefulStopResult> | null = null;

  private startedAt: string | null = null;
  private lastPollAt: string | null = null;
  private processedCount = 0;
  private failedCount = 0;
  private retriedCount = 0;
  private deadLetteredCount = 0;

  constructor(options: BackgroundWorkerOptions) {
    this.executor = options.executor;
    this.workerId =
      options.workerId?.trim() || `worker-${process.pid}-${randomUUID().slice(0, 8)}`;
    this.concurrency = Math.min(64, Math.max(1, Math.trunc(options.concurrency ?? 4)));
    this.pollIntervalMs = Math.max(10, Math.trunc(options.pollIntervalMs ?? 1000));
    this.shutdownTimeoutMs = Math.max(
      100,
      Math.trunc(options.shutdownTimeoutMs ?? 30_000),
    );
    this.now = options.now ?? (() => new Date());
    this.onError = options.onError;
  }

  /**
   * Registers an execution handler for a specific `jobType`.
   */
  registerHandler<TPayload = Record<string, unknown>>(
    jobType: string,
    handler: JobHandler<TPayload>,
  ): this {
    const cleanType = jobType.trim();
    if (!cleanType) {
      throw new Error('jobType is required to register a handler');
    }
    this.handlers.set(cleanType, handler as JobHandler);
    return this;
  }

  /**
   * Returns a live point-in-time snapshot of worker runtime state and counters.
   */
  getSnapshot(): WorkerRuntimeSnapshot {
    return {
      workerId: this.workerId,
      running: this.running,
      stopping: this.stopping,
      concurrency: this.concurrency,
      inFlightCount: this.inFlightPromises.size,
      processedCount: this.processedCount,
      failedCount: this.failedCount,
      retriedCount: this.retriedCount,
      deadLetteredCount: this.deadLetteredCount,
      startedAt: this.startedAt,
      lastPollAt: this.lastPollAt,
    };
  }

  private trackAndExecute(
    job: BackgroundJobRecord,
    onOutcome?: (outcome: 'completed' | 'retry' | 'dead_letter') => void,
  ): Promise<void> {
    const executionKey = randomUUID();
    const abortController = new AbortController();
    this.inFlightAbortControllers.set(job.id, abortController);

    const runPromise = (async () => {
      try {
        const handler = this.handlers.get(job.jobType);
        if (!handler) {
          throw new Error(`No handler registered for jobType "${job.jobType}"`);
        }

        await handler(job, abortController.signal);
        await completeJob(this.executor, job.id, this.workerId, this.now());
        this.processedCount += 1;
        onOutcome?.('completed');
      } catch (error) {
        this.failedCount += 1;
        this.onError?.(error, { phase: 'job', jobId: job.id });

        try {
          const failureResult = await failOrDeadLetterJob(this.executor, {
            job,
            workerId: this.workerId,
            error,
            now: this.now(),
          });
          if (failureResult.outcome === 'retry') {
            this.retriedCount += 1;
            onOutcome?.('retry');
          } else {
            this.deadLetteredCount += 1;
            onOutcome?.('dead_letter');
          }
        } catch (persistError) {
          this.onError?.(persistError, { phase: 'job', jobId: job.id });
        }
      } finally {
        this.inFlightAbortControllers.delete(job.id);
        this.inFlightPromises.delete(executionKey);
      }
    })();

    this.inFlightPromises.set(executionKey, runPromise);
    return runPromise;
  }

  /**
   * Claims up to `concurrency` ready jobs, executes them in parallel, and waits for completion.
   */
  async pollOnce(): Promise<DrainBatchResult> {
    const result: DrainBatchResult = {
      claimed: 0,
      completed: 0,
      retried: 0,
      deadLettered: 0,
    };

    if (this.stopping) {
      return result;
    }

    this.lastPollAt = this.now().toISOString();
    const availableSlots = Math.max(0, this.concurrency - this.inFlightPromises.size);
    const batch: Promise<void>[] = [];

    for (let slot = 0; slot < availableSlots; slot += 1) {
      if (this.stopping) {
        break;
      }

      const job = await claimNextJob(this.executor, this.workerId, this.now());
      if (!job) {
        break;
      }

      result.claimed += 1;
      const promise = this.trackAndExecute(job, (outcome) => {
        if (outcome === 'completed') {
          result.completed += 1;
        } else if (outcome === 'retry') {
          result.retried += 1;
        } else {
          result.deadLettered += 1;
        }
      });
      batch.push(promise);
    }

    if (batch.length > 0) {
      await Promise.allSettled(batch);
    }

    return result;
  }

  /**
   * Continuously drains ready jobs across concurrent slots until queue is empty or worker stops.
   */
  async drainAll(): Promise<DrainBatchResult> {
    const totals: DrainBatchResult = {
      claimed: 0,
      completed: 0,
      retried: 0,
      deadLettered: 0,
    };

    while (!this.stopping) {
      const batch = await this.pollOnce();
      totals.claimed += batch.claimed;
      totals.completed += batch.completed;
      totals.retried += batch.retried;
      totals.deadLettered += batch.deadLettered;

      if (batch.claimed === 0) {
        break;
      }
    }

    return totals;
  }

  /**
   * Starts the background poll loop until `stop()` is invoked.
   */
  start(): void {
    if (this.running) {
      return;
    }
    this.stopping = false;
    this.running = true;
    this.activeDrainPromise = null;
    this.startedAt = this.now().toISOString();

    const loop = async () => {
      while (this.running && !this.stopping) {
        try {
          if (this.inFlightPromises.size < this.concurrency) {
            this.lastPollAt = this.now().toISOString();
            const job = await claimNextJob(this.executor, this.workerId, this.now());
            if (job) {
              void this.trackAndExecute(job);
              if (this.inFlightPromises.size < this.concurrency && !this.stopping) {
                continue;
              }
            }
          }
        } catch (error) {
          this.onError?.(error, { phase: 'poll' });
        }

        if (!this.running || this.stopping) {
          break;
        }

        await new Promise<void>((resolve) => {
          this.loopWakeResolver = resolve;
          this.pollTimer = setTimeout(() => {
            this.pollTimer = null;
            this.loopWakeResolver = null;
            resolve();
          }, this.pollIntervalMs);
        });
      }
    };

    void loop();
  }

  /**
   * Stops claiming new jobs and drains currently running in-flight handlers before exiting.
   */
  async stop(timeoutMs: number = this.shutdownTimeoutMs): Promise<GracefulStopResult> {
    if (this.activeDrainPromise) {
      return this.activeDrainPromise;
    }

    this.stopping = true;
    this.running = false;

    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.loopWakeResolver) {
      const wake = this.loopWakeResolver;
      this.loopWakeResolver = null;
      wake();
    }

    this.activeDrainPromise = (async (): Promise<GracefulStopResult> => {
      const pending = [...this.inFlightPromises.values()];
      if (pending.length === 0) {
        return {
          drainedGracefully: true,
          completedBeforeExit: 0,
          timedOutJobs: 0,
        };
      }

      let finishedCount = 0;
      const tracked = pending.map((promise) =>
        promise.finally(() => {
          finishedCount += 1;
        }),
      );

      const safeTimeout = Math.max(1, Math.trunc(timeoutMs));
      let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
      const drainedGracefully = await Promise.race<boolean>([
        Promise.allSettled(tracked).then(() => true),
        new Promise<boolean>((resolve) => {
          timeoutHandle = setTimeout(() => resolve(false), safeTimeout);
        }),
      ]);

      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }

      if (!drainedGracefully) {
        for (const controller of this.inFlightAbortControllers.values()) {
          controller.abort();
        }
      }

      return {
        drainedGracefully,
        completedBeforeExit: finishedCount,
        timedOutJobs: Math.max(0, pending.length - finishedCount),
      };
    })();

    return this.activeDrainPromise;
  }
}

/**
 * Creates a lightweight HTTP server exposing worker `/health` and `/metrics` endpoints.
 */
export function createWorkerHttpServer(options: {
  executor: LedgerExecutor;
  worker?: BackgroundWorker;
  now?: () => Date;
}): Server {
  const nowFn = options.now ?? (() => new Date());

  return createServer(async (req, res) => {
    const requestUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = requestUrl.pathname;

    if (req.method !== 'GET' || (pathname !== '/health' && pathname !== '/metrics')) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }

    const now = nowFn();
    try {
      const queue = await getQueueDepthMetrics(options.executor, now);
      const health = buildWorkerHealthPayload({
        queue,
        worker: options.worker?.getSnapshot(),
        now,
      });

      if (pathname === '/metrics' && requestUrl.searchParams.get('format') !== 'json') {
        res.writeHead(200, {
          'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        });
        res.end(formatPrometheusWorkerMetrics(health));
        return;
      }

      res.writeHead(health.ok ? 200 : 503, {
        'Content-Type': 'application/json; charset=utf-8',
      });
      res.end(JSON.stringify(health));
    } catch (error) {
      const health = buildWorkerHealthPayload({
        queue: emptyQueueSnapshot(now),
        worker: options.worker?.getSnapshot(),
        ok: false,
        error: error instanceof Error ? error.message : 'Queue health check failed',
        now,
      });

      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(health));
    }
  });
}

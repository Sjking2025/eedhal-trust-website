import { NextResponse } from 'next/server';
import type { LedgerExecutor } from '@/db/ledgerService';
import { createWorkerPool } from './index';
import { getQueueDepthMetrics } from './jobQueueService';
import {
  buildWorkerHealthPayload,
  formatPrometheusWorkerMetrics,
  type QueueDepthSnapshot,
} from './metrics';
import { sanitizeJobError } from './retryPolicy';

export interface WorkerHealthDeps {
  executor?: LedgerExecutor;
  now?: () => Date;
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
 * Handles `GET /api/worker/health`, returning worker queue depth metrics as JSON
 * or Prometheus text exposition format (`?format=prom`).
 */
export async function handleWorkerHealthGet(
  request: Request,
  deps: WorkerHealthDeps = {},
): Promise<NextResponse> {
  const now = (deps.now ?? (() => new Date()))();
  let pool: ReturnType<typeof createWorkerPool> | null = null;

  try {
    const executor = deps.executor ?? (pool = createWorkerPool());
    const queue = await getQueueDepthMetrics(executor, now);
    const health = buildWorkerHealthPayload({ queue, ok: true, now });

    if (new URL(request.url, 'http://127.0.0.1').searchParams.get('format') === 'prom') {
      return new NextResponse(formatPrometheusWorkerMetrics(health), {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        },
      });
    }

    return NextResponse.json(health, { status: 200 });
  } catch (error) {
    const emptyQueue = emptyQueueSnapshot(now);
    return NextResponse.json(
      buildWorkerHealthPayload({
        queue: emptyQueue,
        ok: false,
        error: sanitizeJobError(error),
        now,
      }),
      { status: 503 },
    );
  } finally {
    if (pool) {
      await pool.end().catch(() => undefined);
    }
  }
}

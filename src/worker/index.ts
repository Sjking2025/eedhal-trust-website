import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import type { LedgerExecutor } from '@/db/ledgerService';
import { assertDatabaseUrlConfigured } from '@/lib/env';
import {
  BackgroundWorker,
  createWorkerHttpServer,
  type GracefulStopResult,
} from './backgroundWorker';

export interface WorkerProcessHandle {
  worker: BackgroundWorker;
  shutdown: (signal?: string) => Promise<GracefulStopResult>;
}

/**
 * Creates a `pg.Pool` for the standalone background worker using validated `DATABASE_URL`.
 */
export function createWorkerPool(connectionString?: string): Pool {
  const url = connectionString?.trim() || assertDatabaseUrlConfigured();
  return new Pool({
    connectionString: url,
    max: 10,
  });
}

/**
 * Constructs a `BackgroundWorker` instance with baseline diagnostic handlers registered.
 */
export function createConfiguredWorker(options: {
  executor: LedgerExecutor;
  workerId?: string;
  concurrency?: number;
  pollIntervalMs?: number;
  shutdownTimeoutMs?: number;
}): BackgroundWorker {
  const worker = new BackgroundWorker({
    executor: options.executor,
    workerId: options.workerId,
    concurrency: options.concurrency,
    pollIntervalMs: options.pollIntervalMs,
    shutdownTimeoutMs: options.shutdownTimeoutMs,
  });

  worker.registerHandler('worker.ping', () => undefined);
  return worker;
}

/**
 * Boots the standalone background worker loop, optional health HTTP endpoint,
 * and graceful `SIGTERM` / `SIGINT` drain handlers.
 */
export async function startWorkerProcess(options?: {
  connectionString?: string;
  healthPort?: number;
  concurrency?: number;
  pollIntervalMs?: number;
  shutdownTimeoutMs?: number;
}): Promise<WorkerProcessHandle> {
  const pool = createWorkerPool(options?.connectionString);
  const worker = createConfiguredWorker({
    executor: pool,
    concurrency: options?.concurrency ?? Number(process.env.WORKER_CONCURRENCY || 4),
    pollIntervalMs:
      options?.pollIntervalMs ?? Number(process.env.WORKER_POLL_INTERVAL_MS || 1000),
    shutdownTimeoutMs:
      options?.shutdownTimeoutMs ??
      Number(process.env.WORKER_SHUTDOWN_TIMEOUT_MS || 30_000),
  });

  const healthPort =
    options?.healthPort ?? Number(process.env.WORKER_HEALTH_PORT || 3001);
  const server =
    Number.isFinite(healthPort) && healthPort > 0
      ? createWorkerHttpServer({ executor: pool, worker })
      : null;

  if (server) {
    await new Promise<void>((resolve) => {
      server.listen(healthPort, '127.0.0.1', resolve);
    });
  }

  worker.start();

  let shutdownPromise: Promise<GracefulStopResult> | null = null;
  const shutdown = async (): Promise<GracefulStopResult> => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = (async () => {
      const result = await worker.stop();
      if (server) {
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
        });
      }
      await pool.end();
      return result;
    })();

    return shutdownPromise;
  };

  const onSignal = (signal: NodeJS.Signals) => {
    void shutdown().finally(() => {
      process.exit(signal === 'SIGTERM' || signal === 'SIGINT' ? 0 : 1);
    });
  };

  process.once('SIGTERM', onSignal);
  process.once('SIGINT', onSignal);

  return { worker, shutdown };
}

const currentFile = fileURLToPath(import.meta.url);
const entryArg = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entryArg === currentFile) {
  startWorkerProcess().catch((error: unknown) => {
    console.error(
      'Worker startup failed:',
      error instanceof Error ? error.message : 'Unknown startup error',
    );
    process.exit(1);
  });
}

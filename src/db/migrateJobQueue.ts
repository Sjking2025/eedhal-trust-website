import { DOWN_JOB_QUEUE_STATEMENTS, UP_JOB_QUEUE_STATEMENTS } from './jobQueueSql';
import { runSqlStatements, type SqlExecutor } from './migrateLedger';

/**
 * Applies the `ledger.background_jobs` and `ledger.dead_letter_jobs` DDL and indexes.
 */
export async function migrateJobQueueUp(executor: SqlExecutor): Promise<void> {
  await runSqlStatements(executor, UP_JOB_QUEUE_STATEMENTS);
}

/**
 * Reverses the background job queue tables inside the `ledger` schema.
 */
export async function migrateJobQueueDown(executor: SqlExecutor): Promise<void> {
  await runSqlStatements(executor, DOWN_JOB_QUEUE_STATEMENTS);
}

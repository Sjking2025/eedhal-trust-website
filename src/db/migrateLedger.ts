import { DOWN_LEDGER_STATEMENTS, UP_LEDGER_STATEMENTS } from './ledgerSql';

/**
 * Minimal parameterized SQL executor interface compatible with `pg.Pool` and `pg.PoolClient`.
 */
export interface SqlExecutor {
  query(text: string, values?: readonly unknown[]): Promise<unknown>;
}

/**
 * Executes an ordered sequence of SQL statements against a `SqlExecutor`.
 */
export async function runSqlStatements(
  executor: SqlExecutor,
  statements: readonly string[]
): Promise<void> {
  for (const statement of statements) {
    const trimmed = statement.trim();
    if (!trimmed) {
      continue;
    }
    await executor.query(trimmed);
  }
}

/**
 * Applies the isolated `ledger` schema DDL, indexes, and immutability triggers.
 */
export async function migrateLedgerUp(executor: SqlExecutor): Promise<void> {
  await runSqlStatements(executor, UP_LEDGER_STATEMENTS);
}

/**
 * Reverses the isolated `ledger` schema triggers, function, tables, and schema.
 */
export async function migrateLedgerDown(executor: SqlExecutor): Promise<void> {
  await runSqlStatements(executor, DOWN_LEDGER_STATEMENTS);
}

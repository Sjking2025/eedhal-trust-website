import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';
import {
  migrateLedgerDown,
  migrateLedgerUp,
  type SqlExecutor,
} from '../db/migrateLedger';

function createDrizzleSqlExecutor(db: MigrateUpArgs['db']): SqlExecutor {
  return {
    query: (text: string) => db.execute(sql.raw(text)),
  };
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await migrateLedgerUp(createDrizzleSqlExecutor(db));
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await migrateLedgerDown(createDrizzleSqlExecutor(db));
}

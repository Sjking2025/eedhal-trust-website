import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';
import { migrateJobQueueDown, migrateJobQueueUp } from '../db/migrateJobQueue';
import type { SqlExecutor } from '../db/migrateLedger';

function createDrizzleSqlExecutor(db: MigrateUpArgs['db']): SqlExecutor {
  return {
    query: (text: string) => db.execute(sql.raw(text)),
  };
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await migrateJobQueueUp(createDrizzleSqlExecutor(db));
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await migrateJobQueueDown(createDrizzleSqlExecutor(db));
}

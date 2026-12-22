import * as ledgerIsolation20261222 from './20261222_000001_ledger_isolation';
import * as backgroundJobQueue20261222 from './20261222_000002_background_job_queue';

export const migrations = [
  {
    name: '20261222_000001_ledger_isolation',
    up: ledgerIsolation20261222.up,
    down: ledgerIsolation20261222.down,
  },
  {
    name: '20261222_000002_background_job_queue',
    up: backgroundJobQueue20261222.up,
    down: backgroundJobQueue20261222.down,
  },
];

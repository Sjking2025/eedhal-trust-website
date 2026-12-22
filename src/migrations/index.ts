import * as ledgerIsolation20261222 from './20261222_000001_ledger_isolation';

export const migrations = [
  {
    name: '20261222_000001_ledger_isolation',
    up: ledgerIsolation20261222.up,
    down: ledgerIsolation20261222.down,
  },
];

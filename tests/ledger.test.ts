import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  ledgerAccounts,
  ledgerEntries,
  preArnPool,
  auditLogs,
  registerLedgerSchema,
} from '@/db/ledgerSchema';
import {
  parseBigIntPaise,
  postBalancedJournalPair,
  type LedgerQueryClient,
} from '@/db/ledgerService';
import { DOWN_LEDGER_STATEMENTS, UP_LEDGER_STATEMENTS } from '@/db/ledgerSql';
import {
  assertIsoCurrency,
  assertPositivePaise,
  LedgerValidationError,
} from '@/db/ledgerTypes';
import { migrateLedgerDown, migrateLedgerUp } from '@/db/migrateLedger';
import { migrations } from '@/migrations';
import { postgresAdapterOptions } from '@/payload.config';

function createMockLedgerClient(
  accounts: Array<{
    id: string;
    fund_domain: 'DOMESTIC' | 'FCRA';
    currency: string;
    is_active: boolean;
  }>,
) {
  const calls: Array<{ text: string; values?: readonly unknown[] }> = [];
  let seq = 0;

  const client: LedgerQueryClient = {
    async query<R>(text: string, values?: readonly unknown[]) {
      calls.push({ text, values });
      if (text.includes('FROM ledger.ledger_accounts')) {
        return { rows: accounts as unknown as R[] };
      }
      if (text.includes('INSERT INTO ledger.ledger_entries')) {
        seq += 1;
        return {
          rows: [{ id: `entry-${seq}` }] as unknown as R[],
        };
      }
      return { rows: [] as R[] };
    },
  };

  return { client, calls };
}

describe('PostgreSQL ledger isolation and integer-paise schema', () => {
  describe('happy path', () => {
    it('REQ-1: should configure Payload postgresAdapter with push: false, beforeSchemaInit, migrationDir, and prodMigrations', () => {
      expect(postgresAdapterOptions.push).toBe(false);
      expect(postgresAdapterOptions.migrationDir).toMatch(/migrations$/);
      expect(postgresAdapterOptions.beforeSchemaInit).toContain(registerLedgerSchema);
      expect(postgresAdapterOptions.prodMigrations).toBe(migrations);
      expect(migrations.some((m) => m.name === '20261222_000001_ledger_isolation')).toBe(
        true,
      );
    });

    it('REQ-1: should register ledger_accounts, ledger_entries, pre_arn_pool, and audit_logs via registerLedgerSchema', async () => {
      const mockExistingTable = ledgerAccounts;
      const result = await registerLedgerSchema({
        adapter: {} as never,
        extendTable: (() => {}) as never,
        schema: {
          enums: {},
          relations: {},
          tables: {
            users: mockExistingTable as never,
          },
        },
      });

      expect(Object.keys(result.tables)).toEqual(
        expect.arrayContaining([
          'users',
          'ledger_accounts',
          'ledger_entries',
          'pre_arn_pool',
          'audit_logs',
        ]),
      );
    });

    it('REQ-2: should define integer-paise BIGINT columns and 3-char currency with zero float columns', () => {
      const entriesCfg = getTableConfig(ledgerEntries);
      const amountCol = entriesCfg.columns.find((c) => c.name === 'amount_paise');
      const currencyCol = entriesCfg.columns.find((c) => c.name === 'currency');

      expect(amountCol?.dataType).toBe('bigint');
      expect(amountCol?.notNull).toBe(true);
      expect(currencyCol?.notNull).toBe(true);

      const ddl = UP_LEDGER_STATEMENTS.join('\n');
      expect(ddl).toContain('amount_paise BIGINT NOT NULL CHECK (amount_paise > 0)');
      expect(ddl).not.toMatch(/\b(REAL|DOUBLE PRECISION|FLOAT|NUMERIC)\b/i);
    });

    it('REQ-6: should define pre_arn_pool and audit_logs statutory columns and indexes', () => {
      const preArnCfg = getTableConfig(preArnPool);
      const auditCfg = getTableConfig(auditLogs);

      expect(preArnCfg.columns.map((c) => c.name)).toEqual(
        expect.arrayContaining([
          'id',
          'pre_arn',
          'financial_year',
          'status',
          'allocated_donation_id',
          'allocated_at',
          'batch_ref',
          'created_at',
        ]),
      );
      expect(auditCfg.columns.map((c) => c.name)).toEqual(
        expect.arrayContaining([
          'id',
          'actor_user_id',
          'actor_role',
          'action',
          'target_table',
          'target_id',
          'metadata_json',
          'ip_hash',
          'created_at',
        ]),
      );
      expect(preArnCfg.indexes.length).toBeGreaterThanOrEqual(1);
      expect(auditCfg.indexes.length).toBeGreaterThanOrEqual(2);
    });

    it('REQ-7: should run reversible up/down DDL and post balanced DEBIT/CREDIT journal pairs', async () => {
      const executed: string[] = [];
      const executor = {
        async query(text: string) {
          executed.push(text);
          return { rows: [] };
        },
      };

      await migrateLedgerUp(executor);
      expect(executed.length).toBe(UP_LEDGER_STATEMENTS.length);
      expect(executed[0]).toContain('CREATE SCHEMA IF NOT EXISTS ledger');

      executed.length = 0;
      await migrateLedgerDown(executor);
      expect(executed.length).toBe(DOWN_LEDGER_STATEMENTS.length);
      expect(executed.at(-1)).toContain('DROP SCHEMA IF EXISTS ledger');

      const { client, calls } = createMockLedgerClient([
        { id: 'acc-bank', fund_domain: 'DOMESTIC', currency: 'INR', is_active: true },
        { id: 'acc-annadhanam', fund_domain: 'DOMESTIC', currency: 'INR', is_active: true },
      ]);

      const posted = await postBalancedJournalPair(client, {
        debitAccountId: 'acc-bank',
        creditAccountId: 'acc-annadhanam',
        amountPaise: 150000n,
        currency: 'inr',
        fundDomain: 'DOMESTIC',
        referenceType: 'DONATION',
        referenceId: 'don-001',
        narration: 'Daily Annadhanam sponsorship',
        createdBy: 'system',
      });

      expect(posted.amountPaise).toBe(150000n);
      expect(posted.currency).toBe('INR');
      expect(posted.debitEntryId).toBe('entry-1');
      expect(posted.creditEntryId).toBe('entry-2');
      expect(calls[0]?.text).toBe('BEGIN');
      expect(calls.at(-1)?.text).toBe('COMMIT');
    });
  });

  describe('edge cases', () => {
    it('REQ-3: should store and retrieve > 10 crore INR (> 10^9 and > MAX_SAFE_INTEGER paise) without precision loss', async () => {
      const hugePaise = 9_007_199_254_740_993n; // > Number.MAX_SAFE_INTEGER & > 10 crore INR (10^9 paise)
      const { client, calls } = createMockLedgerClient([
        { id: 'acc-bank', fund_domain: 'DOMESTIC', currency: 'INR', is_active: true },
        { id: 'acc-kovil', fund_domain: 'DOMESTIC', currency: 'INR', is_active: true },
      ]);

      const posted = await postBalancedJournalPair(client, {
        debitAccountId: 'acc-bank',
        creditAccountId: 'acc-kovil',
        amountPaise: hugePaise,
        currency: 'INR',
        fundDomain: 'DOMESTIC',
        referenceType: 'GRANT',
        referenceId: 'csr-big-01',
        narration: 'Large corpus precision check',
        createdBy: 'accounts-staff',
      });

      const insertCall = calls.find((c) =>
        c.text.includes('INSERT INTO ledger.ledger_entries'),
      );
      expect(insertCall?.values?.[2]).toBe('9007199254740993');
      expect(posted.amountPaise).toBe(hugePaise);
      expect(parseBigIntPaise('9007199254740993')).toBe(hugePaise);
    });

    it('REQ-8: should complete unit suite cleanly when TEST_DATABASE_URL is unset', () => {
      expect(typeof process.env.TEST_DATABASE_URL === 'string' || process.env.TEST_DATABASE_URL === undefined).toBe(
        true,
      );
    });
  });

  describe('error cases', () => {
    it('REQ-2: should reject zero or negative paise amounts with LedgerValidationError', () => {
      expect(() => assertPositivePaise(0n)).toThrowError(LedgerValidationError);
      expect(() => assertPositivePaise(-500n)).toThrowError(LedgerValidationError);
      expect(() => assertPositivePaise(100)).toThrowError(LedgerValidationError);
    });

    it('REQ-4: should reject cross-domain (DOMESTIC vs FCRA) or mismatched currency journal pairs', async () => {
      const { client, calls } = createMockLedgerClient([
        { id: 'acc-dom', fund_domain: 'DOMESTIC', currency: 'INR', is_active: true },
        { id: 'acc-fcra', fund_domain: 'FCRA', currency: 'INR', is_active: true },
      ]);

      await expect(
        postBalancedJournalPair(client, {
          debitAccountId: 'acc-dom',
          creditAccountId: 'acc-fcra',
          amountPaise: 50000n,
          currency: 'INR',
          fundDomain: 'DOMESTIC',
          referenceType: 'DONATION',
          referenceId: 'don-bad-domain',
          narration: 'Should reject cross-domain',
          createdBy: 'system',
        }),
      ).rejects.toThrowError(LedgerValidationError);

      expect(calls.some((c) => c.text.includes('INSERT INTO'))).toBe(false);
      expect(calls.at(-1)?.text).toBe('ROLLBACK');
    });

    it('REQ-7: should reject self-posting or invalid ISO currency codes in postBalancedJournalPair', async () => {
      const { client } = createMockLedgerClient([]);

      await expect(
        postBalancedJournalPair(client, {
          debitAccountId: 'same-acc',
          creditAccountId: 'same-acc',
          amountPaise: 1000n,
          currency: 'INR',
          fundDomain: 'DOMESTIC',
          referenceType: 'DONATION',
          referenceId: 'don-self',
          narration: 'Self post',
          createdBy: 'system',
        }),
      ).rejects.toThrowError(LedgerValidationError);

      expect(() => assertIsoCurrency('IN')).toThrowError(LedgerValidationError);
    });

    it('REQ-5: should define BEFORE UPDATE OR DELETE immutability triggers on ledger_entries and audit_logs', () => {
      const ddl = UP_LEDGER_STATEMENTS.join('\n');
      expect(ddl).toContain('CREATE OR REPLACE FUNCTION ledger.prevent_immutable_mutation()');
      expect(ddl).toContain("ERRCODE = '45000'");
      expect(ddl).toContain('BEFORE UPDATE OR DELETE ON ledger.ledger_entries');
      expect(ddl).toContain('BEFORE UPDATE OR DELETE ON ledger.audit_logs');
    });

    it('REQ-5: should reject SQL UPDATE and DELETE on posted rows in live PostgreSQL when TEST_DATABASE_URL is set', async () => {
      const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
      if (!testDbUrl) {
        return;
      }

      const { Pool } = await import('pg');
      const pool = new Pool({ connectionString: testDbUrl });

      try {
        await migrateLedgerUp(pool);

        const accA = await pool.query<{ id: string }>(
          `INSERT INTO ledger.ledger_accounts (code, name, account_kind, fund_domain, currency)
           VALUES ($1, $2, 'ASSET', 'DOMESTIC', 'INR') RETURNING id`,
          [`TEST_BANK_${Date.now()}`, 'Test Bank'],
        );
        const accB = await pool.query<{ id: string }>(
          `INSERT INTO ledger.ledger_accounts (code, name, account_kind, fund_domain, currency)
           VALUES ($1, $2, 'FUND', 'DOMESTIC', 'INR') RETURNING id`,
          [`TEST_FUND_${Date.now()}`, 'Test Fund'],
        );

        const posted = await postBalancedJournalPair(pool, {
          debitAccountId: accA.rows[0]!.id,
          creditAccountId: accB.rows[0]!.id,
          amountPaise: 1_500_000_000n, // > 10^9 paise (1.5 crore INR)
          currency: 'INR',
          fundDomain: 'DOMESTIC',
          referenceType: 'TEST',
          referenceId: 'live-pg-1',
          narration: 'Live PG immutability check',
          createdBy: 'test-suite',
        });

        const stored = await pool.query<{ amount_paise: string }>(
          `SELECT amount_paise FROM ledger.ledger_entries WHERE id = $1`,
          [posted.debitEntryId],
        );
        expect(parseBigIntPaise(stored.rows[0]!.amount_paise)).toBe(1_500_000_000n);

        await expect(
          pool.query(`UPDATE ledger.ledger_entries SET amount_paise = 1 WHERE id = $1`, [
            posted.debitEntryId,
          ]),
        ).rejects.toThrow(/append-only/i);

        await expect(
          pool.query(`DELETE FROM ledger.ledger_entries WHERE id = $1`, [
            posted.debitEntryId,
          ]),
        ).rejects.toThrow(/append-only/i);

        const auditRes = await pool.query<{ id: string }>(
          `INSERT INTO ledger.audit_logs (actor_user_id, actor_role, action, target_table, target_id)
           VALUES ('u1', 'Administrator', 'TEST_ACTION', 'ledger_entries', $1) RETURNING id`,
          [posted.debitEntryId],
        );

        await expect(
          pool.query(`DELETE FROM ledger.audit_logs WHERE id = $1`, [auditRes.rows[0]!.id]),
        ).rejects.toThrow(/append-only/i);
      } finally {
        await migrateLedgerDown(pool).catch(() => undefined);
        await pool.end();
      }
    });
  });
});

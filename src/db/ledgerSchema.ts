import type { PostgresSchemaHook } from '@payloadcms/drizzle/postgres';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  jsonb,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { backgroundJobs, deadLetterJobs } from './jobQueueSchema';
import { ledgerSchema } from './ledgerNamespace';
import type {
  AccountKind,
  EntrySide,
  FundDomain,
  PreArnStatus,
} from './ledgerTypes';

export { ledgerSchema, backgroundJobs, deadLetterJobs };

export const ledgerAccounts = ledgerSchema.table(
  'ledger_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 64 }).notNull().unique(),
    name: varchar('name', { length: 160 }).notNull(),
    accountKind: varchar('account_kind', { length: 24 })
      .$type<AccountKind>()
      .notNull(),
    fundDomain: varchar('fund_domain', { length: 16 })
      .$type<FundDomain>()
      .notNull()
      .default('DOMESTIC'),
    currency: varchar('currency', { length: 3 }).notNull().default('INR'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  () => [
    check(
      'chk_ledger_accounts_kind',
      sql`account_kind IN ('ASSET', 'FUND', 'EXPENSE', 'LIABILITY')`,
    ),
    check(
      'chk_ledger_accounts_fund_domain',
      sql`fund_domain IN ('DOMESTIC', 'FCRA')`,
    ),
  ],
);

export const ledgerEntries = ledgerSchema.table(
  'ledger_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    journalId: uuid('journal_id').notNull(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => ledgerAccounts.id, { onDelete: 'restrict' }),
    entrySide: varchar('entry_side', { length: 8 })
      .$type<EntrySide>()
      .notNull(),
    amountPaise: bigint('amount_paise', { mode: 'bigint' }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('INR'),
    fundDomain: varchar('fund_domain', { length: 16 })
      .$type<FundDomain>()
      .notNull()
      .default('DOMESTIC'),
    referenceType: varchar('reference_type', { length: 64 }).notNull(),
    referenceId: varchar('reference_id', { length: 128 }).notNull(),
    narration: text('narration').notNull(),
    reversesEntryId: uuid('reverses_entry_id'),
    createdBy: varchar('created_by', { length: 128 }).notNull(),
    postedAt: timestamp('posted_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check('chk_ledger_entries_positive_paise', sql`amount_paise > 0`),
    check(
      'chk_ledger_entries_side',
      sql`entry_side IN ('DEBIT', 'CREDIT')`,
    ),
    check(
      'chk_ledger_entries_fund_domain',
      sql`fund_domain IN ('DOMESTIC', 'FCRA')`,
    ),
    index('idx_ledger_entries_journal_id').on(t.journalId),
    index('idx_ledger_entries_account_id').on(t.accountId),
    index('idx_ledger_entries_domain_posted').on(t.fundDomain, t.postedAt),
  ],
);

export const preArnPool = ledgerSchema.table(
  'pre_arn_pool',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    preArn: varchar('pre_arn', { length: 64 }).notNull().unique(),
    financialYear: varchar('financial_year', { length: 9 }).notNull(),
    status: varchar('status', { length: 16 })
      .$type<PreArnStatus>()
      .notNull()
      .default('AVAILABLE'),
    allocatedDonationId: varchar('allocated_donation_id', { length: 128 }),
    allocatedAt: timestamp('allocated_at', { withTimezone: true }),
    batchRef: varchar('batch_ref', { length: 128 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      'chk_pre_arn_pool_status',
      sql`status IN ('AVAILABLE', 'ALLOCATED', 'CANCELLED')`,
    ),
    index('idx_pre_arn_pool_fy_status').on(t.financialYear, t.status),
  ],
);

export const auditLogs = ledgerSchema.table(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: varchar('actor_user_id', { length: 128 }).notNull(),
    actorRole: varchar('actor_role', { length: 64 }).notNull(),
    action: varchar('action', { length: 128 }).notNull(),
    targetTable: varchar('target_table', { length: 128 }).notNull(),
    targetId: varchar('target_id', { length: 128 }).notNull(),
    metadataJson: jsonb('metadata_json')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    ipHash: varchar('ip_hash', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('idx_audit_logs_target').on(t.targetTable, t.targetId),
    index('idx_audit_logs_created_at').on(t.createdAt),
  ],
);

export const ledgerTables = {
  ledger_accounts: ledgerAccounts,
  ledger_entries: ledgerEntries,
  pre_arn_pool: preArnPool,
  audit_logs: auditLogs,
  background_jobs: backgroundJobs,
  dead_letter_jobs: deadLetterJobs,
} as const;

/**
 * Registers the isolated `ledger` schema tables into Payload's Drizzle schema
 * via `beforeSchemaInit` without altering Payload CMS `public` tables.
 */
export const registerLedgerSchema: PostgresSchemaHook = ({ schema }) => ({
  ...schema,
  tables: {
    ...schema.tables,
    ...ledgerTables,
  },
});

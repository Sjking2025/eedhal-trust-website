/**
 * Deterministic, idempotent PostgreSQL DDL statements for the isolated `ledger` schema.
 *
 * All monetary amounts use integer paise (`BIGINT`) with positive-amount `CHECK`
 * constraints and ISO 4217 uppercase 3-letter currency codes. Append-only financial
 * and audit tables (`ledger_entries`, `audit_logs`) are protected by `BEFORE UPDATE OR DELETE`
 * PL/pgSQL immutability triggers.
 */

export const UP_LEDGER_STATEMENTS: readonly string[] = [
  `CREATE SCHEMA IF NOT EXISTS ledger;`,

  `CREATE TABLE IF NOT EXISTS ledger.ledger_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  account_kind VARCHAR(24) NOT NULL CHECK (account_kind IN ('ASSET', 'FUND', 'EXPENSE', 'LIABILITY')),
  fund_domain VARCHAR(16) NOT NULL DEFAULT 'DOMESTIC' CHECK (fund_domain IN ('DOMESTIC', 'FCRA')),
  currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);`,

  `CREATE TABLE IF NOT EXISTS ledger.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id UUID NOT NULL,
  account_id UUID NOT NULL REFERENCES ledger.ledger_accounts(id) ON DELETE RESTRICT,
  entry_side VARCHAR(8) NOT NULL CHECK (entry_side IN ('DEBIT', 'CREDIT')),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  fund_domain VARCHAR(16) NOT NULL DEFAULT 'DOMESTIC' CHECK (fund_domain IN ('DOMESTIC', 'FCRA')),
  reference_type VARCHAR(64) NOT NULL,
  reference_id VARCHAR(128) NOT NULL,
  narration TEXT NOT NULL,
  reverses_entry_id UUID NULL REFERENCES ledger.ledger_entries(id) ON DELETE RESTRICT,
  created_by VARCHAR(128) NOT NULL,
  posted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);`,

  `CREATE TABLE IF NOT EXISTS ledger.pre_arn_pool (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pre_arn VARCHAR(64) NOT NULL UNIQUE,
  financial_year VARCHAR(9) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'ALLOCATED', 'CANCELLED')),
  allocated_donation_id VARCHAR(128) NULL,
  allocated_at TIMESTAMPTZ NULL,
  batch_ref VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);`,

  `CREATE TABLE IF NOT EXISTS ledger.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id VARCHAR(128) NOT NULL,
  actor_role VARCHAR(64) NOT NULL,
  action VARCHAR(128) NOT NULL,
  target_table VARCHAR(128) NOT NULL,
  target_id VARCHAR(128) NOT NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_hash VARCHAR(128) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);`,

  `CREATE INDEX IF NOT EXISTS idx_ledger_entries_journal_id ON ledger.ledger_entries (journal_id);`,
  `CREATE INDEX IF NOT EXISTS idx_ledger_entries_account_id ON ledger.ledger_entries (account_id);`,
  `CREATE INDEX IF NOT EXISTS idx_ledger_entries_domain_posted ON ledger.ledger_entries (fund_domain, posted_at);`,
  `CREATE INDEX IF NOT EXISTS idx_pre_arn_pool_fy_status ON ledger.pre_arn_pool (financial_year, status);`,
  `CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON ledger.audit_logs (target_table, target_id);`,
  `CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON ledger.audit_logs (created_at);`,

  `CREATE OR REPLACE FUNCTION ledger.prevent_immutable_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Rows in %.% are append-only and cannot be mutated via %',
    TG_TABLE_SCHEMA,
    TG_TABLE_NAME,
    TG_OP
    USING ERRCODE = '45000';
END;
$$;`,

  `DROP TRIGGER IF EXISTS trg_ledger_entries_immutable ON ledger.ledger_entries;`,
  `CREATE TRIGGER trg_ledger_entries_immutable
BEFORE UPDATE OR DELETE ON ledger.ledger_entries
FOR EACH ROW
EXECUTE FUNCTION ledger.prevent_immutable_mutation();`,

  `DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON ledger.audit_logs;`,
  `CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON ledger.audit_logs
FOR EACH ROW
EXECUTE FUNCTION ledger.prevent_immutable_mutation();`,
];

export const DOWN_LEDGER_STATEMENTS: readonly string[] = [
  `DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON ledger.audit_logs;`,
  `DROP TRIGGER IF EXISTS trg_ledger_entries_immutable ON ledger.ledger_entries;`,
  `DROP FUNCTION IF EXISTS ledger.prevent_immutable_mutation();`,
  `DROP TABLE IF EXISTS ledger.audit_logs;`,
  `DROP TABLE IF EXISTS ledger.pre_arn_pool;`,
  `DROP TABLE IF EXISTS ledger.ledger_entries;`,
  `DROP TABLE IF EXISTS ledger.ledger_accounts;`,
  `DROP SCHEMA IF EXISTS ledger;`,
];

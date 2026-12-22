/**
 * Deterministic, idempotent PostgreSQL DDL statements for the background job
 * queue and dead-letter queue tables inside the isolated `ledger` schema.
 */

export const UP_JOB_QUEUE_STATEMENTS: readonly string[] = [
  `CREATE SCHEMA IF NOT EXISTS ledger;`,

  `CREATE TABLE IF NOT EXISTS ledger.background_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type VARCHAR(64) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key VARCHAR(160) NULL UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  priority INTEGER NOT NULL DEFAULT 100,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  backoff_ms_schedule JSONB NOT NULL DEFAULT '[60000, 300000, 1800000, 21600000]'::jsonb,
  run_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_at TIMESTAMPTZ NULL,
  locked_by VARCHAR(128) NULL,
  last_error TEXT NULL,
  completed_at TIMESTAMPTZ NULL,
  dead_lettered_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_background_jobs_status CHECK (status IN ('pending', 'processing', 'completed', 'dead_letter')),
  CONSTRAINT chk_background_jobs_attempts CHECK (attempts >= 0),
  CONSTRAINT chk_background_jobs_max_attempts CHECK (max_attempts >= 1)
);`,

  `CREATE TABLE IF NOT EXISTS ledger.dead_letter_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL UNIQUE REFERENCES ledger.background_jobs(id) ON DELETE RESTRICT,
  job_type VARCHAR(64) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempts INTEGER NOT NULL,
  max_attempts INTEGER NOT NULL,
  last_error TEXT NOT NULL,
  failed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolution_status VARCHAR(24) NOT NULL DEFAULT 'unresolved',
  resolved_by VARCHAR(128) NULL,
  resolved_at TIMESTAMPTZ NULL,
  resolution_note TEXT NULL,
  CONSTRAINT chk_dead_letter_jobs_status CHECK (resolution_status IN ('unresolved', 'requeued', 'dismissed')),
  CONSTRAINT chk_dead_letter_jobs_attempts CHECK (attempts >= 1 AND max_attempts >= 1)
);`,

  `CREATE INDEX IF NOT EXISTS idx_background_jobs_claim
  ON ledger.background_jobs (status, run_at, priority, created_at);`,

  `CREATE INDEX IF NOT EXISTS idx_dead_letter_jobs_status_failed
  ON ledger.dead_letter_jobs (resolution_status, failed_at DESC);`,
];

export const DOWN_JOB_QUEUE_STATEMENTS: readonly string[] = [
  `DROP TABLE IF EXISTS ledger.dead_letter_jobs;`,
  `DROP TABLE IF EXISTS ledger.background_jobs;`,
];

import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type {
  DeadLetterResolutionStatus,
  JobStatus,
} from './jobQueueTypes';
import { ledgerSchema } from './ledgerNamespace';

export const backgroundJobs = ledgerSchema.table(
  'background_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobType: varchar('job_type', { length: 64 }).notNull(),
    payload: jsonb('payload')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    idempotencyKey: varchar('idempotency_key', { length: 160 }).unique(),
    status: varchar('status', { length: 24 })
      .$type<JobStatus>()
      .notNull()
      .default('pending'),
    priority: integer('priority').notNull().default(100),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    backoffMsSchedule: jsonb('backoff_ms_schedule')
      .$type<number[]>()
      .notNull()
      .default([60000, 300000, 1800000, 21600000]),
    runAt: timestamp('run_at', { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lockedBy: varchar('locked_by', { length: 128 }),
    lastError: text('last_error'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    deadLetteredAt: timestamp('dead_lettered_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      'chk_background_jobs_status',
      sql`status IN ('pending', 'processing', 'completed', 'dead_letter')`,
    ),
    check('chk_background_jobs_attempts', sql`attempts >= 0`),
    check('chk_background_jobs_max_attempts', sql`max_attempts >= 1`),
    index('idx_background_jobs_claim').on(
      t.status,
      t.runAt,
      t.priority,
      t.createdAt,
    ),
  ],
);

export const deadLetterJobs = ledgerSchema.table(
  'dead_letter_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobId: uuid('job_id')
      .notNull()
      .unique()
      .references(() => backgroundJobs.id, { onDelete: 'restrict' }),
    jobType: varchar('job_type', { length: 64 }).notNull(),
    payload: jsonb('payload')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    attempts: integer('attempts').notNull(),
    maxAttempts: integer('max_attempts').notNull(),
    lastError: text('last_error').notNull(),
    failedAt: timestamp('failed_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    resolutionStatus: varchar('resolution_status', { length: 24 })
      .$type<DeadLetterResolutionStatus>()
      .notNull()
      .default('unresolved'),
    resolvedBy: varchar('resolved_by', { length: 128 }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolutionNote: text('resolution_note'),
  },
  (t) => [
    check(
      'chk_dead_letter_jobs_status',
      sql`resolution_status IN ('unresolved', 'requeued', 'dismissed')`,
    ),
    check(
      'chk_dead_letter_jobs_attempts',
      sql`attempts >= 1 AND max_attempts >= 1`,
    ),
    index('idx_dead_letter_jobs_status_failed').on(
      t.resolutionStatus,
      t.failedAt,
    ),
  ],
);

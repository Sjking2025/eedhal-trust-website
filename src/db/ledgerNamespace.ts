import { pgSchema } from 'drizzle-orm/pg-core';

/**
 * Shared PostgreSQL `ledger` namespace used by isolated ledger and worker tables.
 */
export const ledgerSchema = pgSchema('ledger');

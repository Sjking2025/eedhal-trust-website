import { randomUUID } from 'node:crypto';
import {
  assertFundDomain,
  assertIsoCurrency,
  assertPositivePaise,
  LedgerValidationError,
  type BalancedJournalPairInput,
  type FundDomain,
  type PostedJournalPair,
} from './ledgerTypes';

export interface QueryResultRow {
  [column: string]: unknown;
}

export interface LedgerQueryClient {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[],
  ): Promise<{ rows: R[] }>;
}

export interface ReleasableLedgerClient extends LedgerQueryClient {
  release(): void;
}

export interface LedgerPoolLike extends LedgerQueryClient {
  connect(): Promise<ReleasableLedgerClient>;
}

export type LedgerExecutor = LedgerQueryClient | LedgerPoolLike;

interface AccountGuardRow extends QueryResultRow {
  id: string;
  fund_domain: FundDomain;
  currency: string;
  is_active: boolean;
}

interface InsertedEntryRow extends QueryResultRow {
  id: string;
}

export interface PostJournalOptions {
  /** Set true if caller already manages the surrounding BEGIN/COMMIT transaction. */
  inTransaction?: boolean;
}

/**
 * Parses PostgreSQL BIGINT (returned as string or bigint by pg/Drizzle) into exact JS bigint.
 */
export function parseBigIntPaise(raw: bigint | string | number): bigint {
  if (typeof raw === 'bigint') {
    return raw;
  }
  if (typeof raw === 'number') {
    if (!Number.isSafeInteger(raw)) {
      throw new LedgerValidationError(
        'Unsafe integer number received for paise value; pass bigint or decimal string',
      );
    }
    return BigInt(raw);
  }
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) {
    return BigInt(raw.trim());
  }
  throw new LedgerValidationError('Invalid BIGINT paise value');
}

function assertNonEmptyText(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new LedgerValidationError(`${fieldName} is required`);
  }
  return trimmed;
}

function isPoolLike(executor: LedgerExecutor): executor is LedgerPoolLike {
  return (
    'connect' in executor &&
    typeof (executor as LedgerPoolLike).connect === 'function'
  );
}

/**
 * Posts an atomic, balanced DEBIT/CREDIT pair into `ledger.ledger_entries`.
 * Enforces positive bigint paise, same currency, and same FCRA/DOMESTIC fund domain.
 */
export async function postBalancedJournalPair(
  executor: LedgerExecutor,
  input: BalancedJournalPairInput,
  options: PostJournalOptions = {},
): Promise<PostedJournalPair> {
  const debitAccountId = assertNonEmptyText(input.debitAccountId, 'debitAccountId');
  const creditAccountId = assertNonEmptyText(input.creditAccountId, 'creditAccountId');

  if (debitAccountId === creditAccountId) {
    throw new LedgerValidationError(
      'debitAccountId and creditAccountId must reference distinct accounts',
    );
  }

  const amountPaise = assertPositivePaise(input.amountPaise);
  const currency = assertIsoCurrency(input.currency);
  const fundDomain = assertFundDomain(input.fundDomain);
  const referenceType = assertNonEmptyText(input.referenceType, 'referenceType');
  const referenceId = assertNonEmptyText(input.referenceId, 'referenceId');
  const narration = assertNonEmptyText(input.narration, 'narration');
  const createdBy = assertNonEmptyText(input.createdBy, 'createdBy');
  const journalId = input.journalId?.trim() || randomUUID();

  const manageTx = !options.inTransaction;
  const leased = manageTx && isPoolLike(executor) ? await executor.connect() : null;
  const client: LedgerQueryClient = leased ?? executor;

  try {
    if (manageTx) {
      await client.query('BEGIN');
    }

    const accountsRes = await client.query<AccountGuardRow>(
      `SELECT id, fund_domain, currency, is_active
       FROM ledger.ledger_accounts
       WHERE id IN ($1, $2)`,
      [debitAccountId, creditAccountId],
    );

    const byId = new Map<string, AccountGuardRow>(
      accountsRes.rows.map((row) => [row.id, row]),
    );

    const debitAccount = byId.get(debitAccountId);
    const creditAccount = byId.get(creditAccountId);

    if (!debitAccount || !creditAccount) {
      throw new LedgerValidationError(
        'Both debitAccountId and creditAccountId must exist in ledger.ledger_accounts',
      );
    }

    if (!debitAccount.is_active || !creditAccount.is_active) {
      throw new LedgerValidationError(
        'Cannot post journal entries to an inactive ledger account',
      );
    }

    if (
      debitAccount.fund_domain !== fundDomain ||
      creditAccount.fund_domain !== fundDomain
    ) {
      throw new LedgerValidationError(
        `Cross-domain posting blocked: both accounts must belong to fund_domain ${fundDomain}`,
      );
    }

    if (
      debitAccount.currency !== currency ||
      creditAccount.currency !== currency
    ) {
      throw new LedgerValidationError(
        `Currency mismatch: both accounts must match currency ${currency}`,
      );
    }

    const amountParam = amountPaise.toString();

    const debitRes = await client.query<InsertedEntryRow>(
      `INSERT INTO ledger.ledger_entries
        (journal_id, account_id, entry_side, amount_paise, currency, fund_domain, reference_type, reference_id, narration, created_by)
       VALUES ($1, $2, 'DEBIT', $3::bigint, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        journalId,
        debitAccountId,
        amountParam,
        currency,
        fundDomain,
        referenceType,
        referenceId,
        narration,
        createdBy,
      ],
    );

    const creditRes = await client.query<InsertedEntryRow>(
      `INSERT INTO ledger.ledger_entries
        (journal_id, account_id, entry_side, amount_paise, currency, fund_domain, reference_type, reference_id, narration, created_by)
       VALUES ($1, $2, 'CREDIT', $3::bigint, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        journalId,
        creditAccountId,
        amountParam,
        currency,
        fundDomain,
        referenceType,
        referenceId,
        narration,
        createdBy,
      ],
    );

    const debitEntryId = debitRes.rows[0]?.id;
    const creditEntryId = creditRes.rows[0]?.id;

    if (!debitEntryId || !creditEntryId) {
      throw new LedgerValidationError(
        'Failed to persist balanced DEBIT/CREDIT journal pair',
      );
    }

    if (manageTx) {
      await client.query('COMMIT');
    }

    return {
      journalId,
      debitEntryId,
      creditEntryId,
      amountPaise,
      currency,
      fundDomain,
    };
  } catch (err) {
    if (manageTx) {
      await client.query('ROLLBACK').catch(() => undefined);
    }
    throw err;
  } finally {
    leased?.release();
  }
}

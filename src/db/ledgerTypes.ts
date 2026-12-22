export type FundDomain = 'DOMESTIC' | 'FCRA';
export type AccountKind = 'ASSET' | 'FUND' | 'EXPENSE' | 'LIABILITY';
export type EntrySide = 'DEBIT' | 'CREDIT';
export type PreArnStatus = 'AVAILABLE' | 'ALLOCATED' | 'CANCELLED';

export interface LedgerAccountRow {
  id: string;
  code: string;
  name: string;
  accountKind: AccountKind;
  fundDomain: FundDomain;
  currency: string;
  isActive: boolean;
  createdAt: Date | string;
}

export interface BalancedJournalPairInput {
  journalId?: string;
  debitAccountId: string;
  creditAccountId: string;
  amountPaise: bigint;
  currency: string;
  fundDomain: FundDomain;
  referenceType: string;
  referenceId: string;
  narration: string;
  createdBy: string;
}

export interface PostedJournalPair {
  journalId: string;
  debitEntryId: string;
  creditEntryId: string;
  amountPaise: bigint;
  currency: string;
  fundDomain: FundDomain;
}

export class LedgerValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LedgerValidationError';
  }
}

const ISO_CURRENCY_REGEX = /^[A-Z]{3}$/;

/**
 * Ensures monetary values are strictly positive bigint paise integers.
 */
export function assertPositivePaise(value: unknown): bigint {
  if (typeof value !== 'bigint' || value <= 0n) {
    throw new LedgerValidationError(
      'amountPaise must be a positive bigint integer greater than 0n',
    );
  }
  return value;
}

/**
 * Normalizes and validates a 3-letter uppercase ISO 4217 currency code.
 */
export function assertIsoCurrency(code: unknown): string {
  if (typeof code !== 'string') {
    throw new LedgerValidationError('currency must be a 3-letter ISO 4217 string');
  }
  const normalized = code.trim().toUpperCase();
  if (!ISO_CURRENCY_REGEX.test(normalized)) {
    throw new LedgerValidationError(
      'currency must be a 3-letter uppercase ISO 4217 code (e.g. INR)',
    );
  }
  return normalized;
}

/**
 * Validates that a value is a supported ledger fund domain ('DOMESTIC' | 'FCRA').
 */
export function assertFundDomain(value: unknown): FundDomain {
  if (value === 'DOMESTIC' || value === 'FCRA') {
    return value;
  }
  throw new LedgerValidationError(
    'fundDomain must be either "DOMESTIC" or "FCRA"',
  );
}

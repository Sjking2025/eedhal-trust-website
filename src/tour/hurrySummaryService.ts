import { Pool } from 'pg';
import { parseBigIntPaise } from '@/db/ledgerService';
import type { FundDomain } from '@/db/ledgerTypes';

export interface LedgerEntrySummary {
  journalId: string;
  referenceType: string;
  narration: string;
  amountFormatted: string;
  currency: string;
  fundDomain: FundDomain;
  postedAt: string;
}

export interface HurrySummaryData {
  registrations: readonly string[];
  latestLedgerEntry: LedgerEntrySummary | null;
  highlights: readonly string[];
  generatedAt: string;
}

export interface HurrySummaryOptions {
  loadLatestLedgerEntry?: () => Promise<LedgerEntrySummary | null>;
  now?: Date;
}

const DEFAULT_REGISTRATIONS: readonly string[] = [
  'Registered Charitable Trust (Eedhal Arakkattalai • Tamil Nadu)',
  '12A & 80G Tax-Exemption Compliance Workflow Ready (Pre-ARN / Form 114)',
  'Domestic INR & FCRA Ledger Schema Isolation Active',
];

const DEFAULT_HIGHLIGHTS: readonly string[] = [
  'Sidhalamadaindha Kovilgal Meetka — rescuing neglected ancient rural village shrines',
  'Daily Annadhanam — serving freshly cooked midday meals to 100+ people every day (₹3,500/day)',
  'Nithya Deepam & Caretaker Support — keeping restored village temples lit daily',
];

/**
 * Formats integer paise (`bigint`) cleanly into readable INR rupees text.
 */
export function formatPaiseToCurrencyDisplay(
  amountPaise: bigint,
  currency = 'INR',
): string {
  const whole = amountPaise / 100n;
  const fraction = amountPaise % 100n;
  const wholeFormatted = whole.toLocaleString('en-IN');
  const fractionText =
    fraction > 0n ? `.${fraction.toString().padStart(2, '0')}` : '';
  return currency === 'INR'
    ? `\u20B9${wholeFormatted}${fractionText}`
    : `${currency} ${wholeFormatted}${fractionText}`;
}

async function queryLatestLedgerEntry(): Promise<LedgerEntrySummary | null> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    return null;
  }

  const pool = new Pool({ connectionString: databaseUrl, max: 2 });
  try {
    const result = await pool.query<{
      journal_id: string;
      reference_type: string;
      narration: string;
      amount_paise: bigint | string | number;
      currency: string;
      fund_domain: FundDomain;
      posted_at: Date | string;
    }>(
      `SELECT journal_id, reference_type, narration, amount_paise, currency, fund_domain, posted_at
       FROM ledger.ledger_entries
       WHERE entry_side = 'DEBIT'
       ORDER BY posted_at DESC
       LIMIT 1;`,
    );

    const row = result.rows[0];
    if (!row) {
      return null;
    }

    const amountPaise = parseBigIntPaise(row.amount_paise);
    const postedIso =
      row.posted_at instanceof Date
        ? row.posted_at.toISOString()
        : String(row.posted_at);

    return {
      journalId: String(row.journal_id),
      referenceType: String(row.reference_type),
      narration: String(row.narration),
      amountFormatted: formatPaiseToCurrencyDisplay(amountPaise, row.currency),
      currency: String(row.currency),
      fundDomain: row.fund_domain,
      postedAt: postedIso,
    };
  } catch {
    return null;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

/**
 * Loads one-screen "I am in a hurry" summary data covering trust registrations,
 * core seva facts, and the latest verified ledger entry when available.
 */
export async function getHurrySummaryData(
  options: HurrySummaryOptions = {},
): Promise<HurrySummaryData> {
  const now = options.now ?? new Date();
  let latestLedgerEntry: LedgerEntrySummary | null = null;

  try {
    latestLedgerEntry = options.loadLatestLedgerEntry
      ? await options.loadLatestLedgerEntry()
      : await queryLatestLedgerEntry();
  } catch {
    latestLedgerEntry = null;
  }

  return {
    registrations: DEFAULT_REGISTRATIONS,
    latestLedgerEntry,
    highlights: DEFAULT_HIGHLIGHTS,
    generatedAt: now.toISOString(),
  };
}

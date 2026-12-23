import Link from 'next/link';
import type { HurrySummaryData } from '@/tour/hurrySummaryService';

export interface HurrySummarySectionProps {
  summary: HurrySummaryData;
}

/**
 * One-screen "I am in a hurry" overview displaying trust registrations,
 * latest verified ledger entry, mission snapshot, and direct Give CTA.
 */
export function HurrySummarySection({ summary }: HurrySummarySectionProps) {
  const { registrations, latestLedgerEntry, highlights } = summary;

  return (
    <section
      id="hurry-summary"
      aria-labelledby="hurry-summary-heading"
      className="hurry-summary-band"
    >
      <div className="container">
        <div className="card hurry-summary-card emc-dot-grid">
          <div className="hurry-summary-header">
            <span className="emc-eyebrow">
              <span className="emc-eyebrow-dot" aria-hidden="true" />
              I AM IN A HURRY &bull; ONE-SCREEN SUMMARY
            </span>
            <h2 id="hurry-summary-heading">
              Verified Trust Essentials &amp; Quick Donate
            </h2>
            <p className="hurry-summary-lead">
              Short on time? Review Eedhal Trust&apos;s compliance credentials,
              latest ledger activity, and donate directly without scrolling the
              full documentary film.
            </p>
          </div>

          <div className="hurry-bento-grid">
            <article className="hurry-tile">
              <h3>Trust Registrations</h3>
              <ul className="hurry-list">
                {registrations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>

            <article className="hurry-tile">
              <h3>Latest Ledger Entry</h3>
              {latestLedgerEntry ? (
                <div className="hurry-ledger-box">
                  <strong className="tabular-nums hurry-ledger-amount">
                    {latestLedgerEntry.amountFormatted} (
                    {latestLedgerEntry.fundDomain})
                  </strong>
                  <p className="hurry-ledger-narration">
                    {latestLedgerEntry.narration}
                  </p>
                  <span className="hurry-ledger-meta tabular-nums">
                    {latestLedgerEntry.referenceType} &bull;{' '}
                    {latestLedgerEntry.postedAt.slice(0, 10)}
                  </span>
                </div>
              ) : (
                <div className="hurry-ledger-box">
                  <strong className="hurry-ledger-amount">
                    Double-Entry Ledger Active
                  </strong>
                  <p className="hurry-ledger-narration">
                    PostgreSQL isolated `ledger` schema ready (`bigint` paise,
                    DOMESTIC &amp; FCRA separation). No public posted entry in
                    this preview environment yet.
                  </p>
                </div>
              )}
              <Link href="/accounts" className="visit-map-page-link">
                Open full transparency accounts &rarr;
              </Link>
            </article>

            <article className="hurry-tile">
              <h3>Active Seva Pillars</h3>
              <ul className="hurry-list">
                {highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          </div>

          <div className="actions">
            <Link href="/give" className="btn btn-primary btn-split">
              <span>Give Now (80G Receipt)</span>
              <span className="btn-arrow-chip" aria-hidden="true">
                &rarr;
              </span>
            </Link>
            <Link href="/documents" className="btn btn-secondary">
              Trust Documents
            </Link>
            <Link href="/work" className="btn btn-secondary">
              Explore Our Work
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

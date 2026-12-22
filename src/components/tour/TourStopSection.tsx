import Link from 'next/link';
import type { PublishedTourStop } from '@/tour/tourTypes';
import { GateClip } from './GateClip';

export interface TourStopSectionProps {
  stop: PublishedTourStop;
  /** When true (e.g. `/visit/{stop}`), renders full Prev/Next sequence links. */
  showSequentialNav?: boolean;
  /** Uses semantic `<h1>` on standalone stop page, `<h2>` inside homepage tour. */
  headingLevel?: 'h1' | 'h2';
}

/**
 * Server-rendered guided tour stop framed with EMC Bento surfaces, pill eyebrow,
 * Place before claim context, fallback still image, and Split-Arrow CTA navigation.
 */
export function TourStopSection({
  stop,
  showSequentialNav = false,
  headingLevel = 'h2',
}: TourStopSectionProps) {
  const headingId = `${stop.slug}-heading`;

  return (
    <section
      id={stop.slug}
      aria-labelledby={headingId}
      className="card tour-stop-section"
      data-stop-slug={stop.slug}
      data-stop-number={String(stop.stopNumber)}
    >
      <div className="tour-stop-header">
        <span className="emc-eyebrow">
          <span className="emc-eyebrow-dot" aria-hidden="true" />
          <span className="tabular-nums">
            Stop {stop.stopNumber} of {stop.totalStops}
          </span>
          <span>&bull; {stop.locationLabel}</span>
        </span>

        {headingLevel === 'h1' ? (
          <h1 id={headingId}>{stop.title}</h1>
        ) : (
          <h2 id={headingId}>{stop.title}</h2>
        )}

        <p className="tour-stop-activity">{stop.activitySummary}</p>
        <p className="tour-stop-cost">
          <strong>Cost &amp; context:</strong> {stop.costContext}
        </p>
      </div>

      {stop.slug === 'the-gate' ? (
        <GateClip
          fallbackStillUrl={stop.fallbackStillUrl}
          fallbackStillAlt={stop.fallbackStillAlt}
          videoClipUrl={stop.videoClipUrl}
          videoDurationSeconds={stop.videoDurationSeconds}
        />
      ) : (
        <figure className="tour-media-frame">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={stop.fallbackStillUrl}
            alt={stop.fallbackStillAlt}
            className="tour-stop-still"
            loading="lazy"
          />
        </figure>
      )}

      <p className="tour-stop-body">{stop.body}</p>

      <div className="actions">
        <Link href={stop.ctaHref} className="btn btn-primary btn-split">
          <span>{stop.ctaLabel}</span>
          <span className="btn-arrow-chip" aria-hidden="true">
            &rarr;
          </span>
        </Link>
        {showSequentialNav ? (
          <Link href={`/#${stop.slug}`} className="btn btn-secondary">
            View on homepage tour
          </Link>
        ) : (
          <Link href={`/visit/${stop.slug}`} className="btn btn-secondary">
            Open stop {stop.stopNumber} page
          </Link>
        )}
      </div>

      {showSequentialNav ? (
        <nav aria-label="Adjacent Tour Stops" className="tour-sequence-nav">
          {stop.prevStop ? (
            <Link
              href={`/visit/${stop.prevStop.slug}`}
              className="tour-nav-link"
              rel="prev"
            >
              &larr; Previous: {stop.prevStop.stopNumber}. {stop.prevStop.title}
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}

          {stop.nextStop ? (
            <Link
              href={`/visit/${stop.nextStop.slug}`}
              className="tour-nav-link"
              rel="next"
            >
              Next: {stop.nextStop.stopNumber}. {stop.nextStop.title} &rarr;
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
        </nav>
      ) : null}
    </section>
  );
}

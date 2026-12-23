import Link from 'next/link';
import type { PublishedTourStop } from '@/tour/tourTypes';

export interface VisitMapNavProps {
  stops: readonly PublishedTourStop[];
  /** Highlights the current stop slug when rendered inside `/visit/{stop}`. */
  activeSlug?: string;
  /** True when rendered on `/` so `#slug` jumps directly to homepage scenes. */
  isHomepage?: boolean;
}

/**
 * Progressive-enhancement Visit Map built on native `<details>` + `<nav>` so all
 * published scenes remain inspectable and navigable even when JavaScript is disabled.
 */
export function VisitMapNav({
  stops,
  activeSlug,
  isHomepage = true,
}: VisitMapNavProps) {
  return (
    <section
      id="visit-map"
      aria-labelledby="visit-map-heading"
      className="container visit-map-section"
    >
      <details open className="visit-map-disclosure">
        <summary id="visit-map-heading" className="visit-map-summary">
          <span>
            Visit Map ({stops.length} published{' '}
            {stops.length === 1 ? 'stop' : 'stops'})
          </span>
          <span className="visit-map-hint">
            Practical index &bull; Jump directly to any scene or open stop page
          </span>
        </summary>

        <nav aria-label="Visit Map" className="visit-map-nav">
          {stops.length === 0 ? (
            <p className="visit-map-empty">
              No published tour stops are currently available.
            </p>
          ) : (
            <ol className="visit-map-list">
              {stops.map((stop) => {
                const isActive = stop.slug === activeSlug;
                const sectionHref = isHomepage
                  ? `#${stop.slug}`
                  : `/#${stop.slug}`;

                return (
                  <li
                    key={stop.slug}
                    className={`visit-map-item${isActive ? ' visit-map-item-active' : ''}`}
                  >
                    <span className="visit-map-num">
                      {stop.stopNumber} / {stop.totalStops} &bull;{' '}
                      {stop.sceneLabel}
                    </span>
                    <div className="visit-map-meta">
                      <a href={sectionHref} className="visit-map-anchor">
                        {stop.title}
                      </a>
                      <span className="visit-map-location">
                        {stop.locationLabel}
                      </span>
                    </div>
                    <Link
                      href={`/visit/${stop.slug}`}
                      aria-current={isActive ? 'page' : undefined}
                      className="visit-map-page-link"
                    >
                      Open stop {stop.stopNumber}
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </nav>
      </details>
    </section>
  );
}

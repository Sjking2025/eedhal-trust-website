import type { CSSProperties } from 'react';
import Link from 'next/link';
import type { PublishedTourStop } from '@/tour/tourTypes';
import { CountUpStat } from './CountUpStat';
import { GateClip } from './GateClip';

export interface TourStopSectionProps {
  stop: PublishedTourStop;
  /** Selects full-bleed sticky documentary presentation vs standalone stop view. */
  layoutVariant?: 'storyboard' | 'detail';
  /** When true (e.g. `/visit/{stop}`), renders full Prev/Next sequence links. */
  showSequentialNav?: boolean;
  /** Uses semantic `<h1>` for opening Scene 01 or standalone stop page, `<h2>` otherwise. */
  headingLevel?: 'h1' | 'h2';
}

function renderSceneHeadline(stop: PublishedTourStop, isOpeningScene: boolean) {
  if (isOpeningScene) {
    return (
      <>
        <span className="storyboard-brand-overline scene-01-logo">
          EEDHAL ARAKKATTALAI &bull; EEDHAL TRUST
        </span>
        <span className="emc-mark scene-01-headline">{stop.headlineQuote}</span>
      </>
    );
  }

  if (stop.slug === 'work-rooms' && stop.headlineQuote.includes('kindness')) {
    const [before, after] = stop.headlineQuote.split('kindness');
    return (
      <>
        {before}
        <span className="emc-mark scene-03-kindness-word">kindness</span>
        {after}
      </>
    );
  }

  return stop.headlineQuote;
}

/**
 * Renders one chapter/stop in Eedhal Arakkattalai's motion-directed documentary (`/` storyboard)
 * or standalone stop route (`/visit/{stop}`), preserving full no-JS SSR readability.
 */
export function TourStopSection({
  stop,
  layoutVariant = 'detail',
  showSequentialNav = false,
  headingLevel = 'h2',
}: TourStopSectionProps) {
  const headingId = `${stop.slug}-heading`;
  const isOpeningScene = layoutVariant === 'storyboard' && stop.stopNumber === 1;
  const themeClass = `scene-theme-${stop.sceneTheme}`;

  if (layoutVariant === 'storyboard') {
    const isIdentityScene = stop.slug === 'the-people';
    const isImpactScene = stop.slug === 'accounts-room';
    const hasMontage =
      Array.isArray(stop.montageGallery) && stop.montageGallery.length > 0;
    const hasParticipationPaths =
      Array.isArray(stop.participationPaths) &&
      stop.participationPaths.length > 0;

    return (
      <section
        id={stop.slug}
        aria-labelledby={headingId}
        className={`storyboard-scene scene-id-${stop.slug} ${themeClass}`}
        style={{ '--scene-p': '0.5' } as CSSProperties}
        data-scene-stage
        data-in-view="true"
        data-stop-slug={stop.slug}
        data-stop-number={String(stop.stopNumber)}
        data-scene-code={stop.sceneLabel}
      >
        <div className="storyboard-sticky-stage">
          {stop.slug === 'the-gate' ? (
            <div className="storyboard-media-backdrop scene-01-camera-backdrop">
              <GateClip
                fallbackStillUrl={stop.fallbackStillUrl}
                fallbackStillAlt={stop.fallbackStillAlt}
                videoClipUrl={stop.videoClipUrl}
                videoDurationSeconds={stop.videoDurationSeconds}
              />
            </div>
          ) : (
            <div className="storyboard-media-backdrop">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={stop.fallbackStillUrl}
                alt={stop.fallbackStillAlt}
                className={`tour-stop-still storyboard-backdrop-img${stop.slug === 'courtyard' ? ' scene-02-circle-mask' : ''}`}
                loading={stop.stopNumber <= 2 ? 'eager' : 'lazy'}
              />
              {stop.secondaryStillUrl ? (
                <>
                  <svg
                    className="scene-02-connector"
                    viewBox="0 0 240 60"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 46 C 72 8, 168 52, 236 14"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={stop.secondaryStillUrl}
                    alt={stop.secondaryStillAlt ?? stop.fallbackStillAlt}
                    className="storyboard-secondary-inset"
                    loading="lazy"
                  />
                </>
              ) : null}
            </div>
          )}

          <div
            className={`container storyboard-content${isIdentityScene ? ' emc-dot-grid' : ''}`}
          >
            <div className="storyboard-kicker-row">
              <span className="emc-eyebrow">
                <span className="emc-eyebrow-dot" aria-hidden="true" />
                <span className="tabular-nums">{stop.sceneLabel}</span>
                <span>&bull; {stop.title}</span>
              </span>
              <span className="storyboard-scroll-pill tabular-nums">
                Stop {stop.stopNumber} of {stop.totalStops} &bull;{' '}
                {stop.scrollWindowLabel}
              </span>
            </div>

            {isIdentityScene ? (
              <div className="storyboard-identity-emblem" aria-hidden="true">
                EA
              </div>
            ) : null}

            {headingLevel === 'h1' ? (
              <h1 id={headingId} className="storyboard-headline">
                {renderSceneHeadline(stop, isOpeningScene)}
              </h1>
            ) : (
              <h2 id={headingId} className="storyboard-headline">
                {renderSceneHeadline(stop, isOpeningScene)}
              </h2>
            )}

            <p
              className={`storyboard-place-line${isOpeningScene ? ' scene-01-subtitle' : ''}`}
            >
              <strong>{stop.locationLabel}</strong>
            </p>
            <p
              className={`tour-stop-activity storyboard-lead${isOpeningScene ? ' scene-01-subtitle' : ''}`}
            >
              {stop.activitySummary}
            </p>
            <p className="tour-stop-body">{stop.body}</p>
            <p className="tour-stop-cost">{stop.costContext}</p>

            {isImpactScene ? (
              <div
                className="impact-stats-grid"
                aria-label="Verified Impact Metrics"
              >
                <CountUpStat
                  target={100}
                  suffix="+"
                  label="Daily Annadhanam meals served"
                />
                <CountUpStat
                  target={3000}
                  suffix="+"
                  label="Nutritious meals served monthly"
                />
                <CountUpStat
                  target={4}
                  label="Active trust seva pillars"
                />
                <CountUpStat
                  target={100}
                  suffix="%"
                  label="Double-entry ledger isolation"
                />
              </div>
            ) : null}

            {hasMontage ? (
              <div
                className="storyboard-montage-grid"
                aria-label="Our Actions Montage"
              >
                {stop.montageGallery?.map((item, idx) => (
                  <article key={item.title} className="storyboard-montage-frame">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      className="storyboard-montage-img"
                      loading="lazy"
                    />
                    <div className="storyboard-montage-caption">
                      <span className="storyboard-montage-loc tabular-nums">
                        {String(idx + 1).padStart(2, '0')} /{' '}
                        {String(stop.montageGallery?.length ?? 0).padStart(
                          2,
                          '0',
                        )}{' '}
                        &bull; {item.location}
                      </span>
                      <h3>{item.title}</h3>
                      <p>{item.caption}</p>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            <div
              className={`actions${isOpeningScene ? ' scene-01-scroll-hint' : ''}`}
            >
              {hasParticipationPaths ? (
                stop.participationPaths?.map((path) => (
                  <Link
                    key={path.label}
                    href={path.href}
                    className={
                      path.emphasis === 'primary'
                        ? 'btn btn-primary btn-split'
                        : 'btn btn-secondary'
                    }
                  >
                    <span>{path.label}</span>
                    {path.emphasis === 'primary' ? (
                      <span className="btn-arrow-chip" aria-hidden="true">
                        &rarr;
                      </span>
                    ) : null}
                  </Link>
                ))
              ) : (
                <Link href={stop.ctaHref} className="btn btn-primary btn-split">
                  <span>{stop.ctaLabel}</span>
                  <span className="btn-arrow-chip" aria-hidden="true">
                    {isOpeningScene ? '\u2193' : '\u2192'}
                  </span>
                </Link>
              )}

              <Link href={`/visit/${stop.slug}`} className="btn btn-secondary">
                Read stop {stop.stopNumber} detail
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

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
            {stop.sceneLabel} &bull; Stop {stop.stopNumber} of {stop.totalStops}
          </span>
          <span>&bull; {stop.locationLabel}</span>
        </span>

        {headingLevel === 'h1' ? (
          <h1 id={headingId}>
            {stop.title} &mdash; {stop.headlineQuote}
          </h1>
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
            View on storyboard tour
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

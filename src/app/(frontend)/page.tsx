import Link from 'next/link';
import { SiteFooter } from '@/components/tour/SiteFooter';
import { SiteHeader } from '@/components/tour/SiteHeader';
import { TourStopSection } from '@/components/tour/TourStopSection';
import { VisitMapNav } from '@/components/tour/VisitMapNav';
import { getPublishedTourStops } from '@/tour/tourRepository';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const stops = await getPublishedTourStops();
  const firstStop = stops[0];

  return (
    <>
      <SiteHeader visitMapHref="#visit-map" />

      <main id="main-content" className="container stack-lg">
        <section
          className="hero emc-dot-grid stack-md"
          aria-labelledby="trust-heading"
        >
          <span className="emc-eyebrow">
            <span className="emc-eyebrow-dot" aria-hidden="true" />
            <span className="emc-mark">Sidhalamadaindha Kovilgal Meetka</span>{' '}
            &bull; Daily Annadhanam (<span className="tabular-nums">100+</span>{' '}
            People)
          </span>
          <h1 id="trust-heading">
            <span className="hero-dim-line">
              {stops.length}-stop guided campus walk
            </span>
            <span>From The gate to The front desk</span>
          </h1>
          <p className="lead">
            Eedhal Trust rescues ancient dilapidated village temples
            (Sidhalamadaindha Kovilgal Meetka) and serves freshly cooked Daily
            Annadhanam to over 100 people every day. Read every stop below in
            sequence or jump straight from the Visit Map.
          </p>
          <div className="actions">
            {firstStop ? (
              <a
                href={`#${firstStop.slug}`}
                className="btn btn-primary btn-split"
              >
                <span>Begin at Stop 1: {firstStop.title}</span>
                <span className="btn-arrow-chip" aria-hidden="true">
                  &rarr;
                </span>
              </a>
            ) : null}
            <Link href="/give" className="btn btn-secondary">
              Support Daily Seva
            </Link>
          </div>
        </section>

        <VisitMapNav stops={stops} isHomepage />

        <div className="tour-stop-list" aria-label="Guided Campus Tour Stops">
          {stops.map((stop) => (
            <TourStopSection key={stop.slug} stop={stop} headingLevel="h2" />
          ))}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

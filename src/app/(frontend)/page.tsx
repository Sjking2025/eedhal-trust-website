import Link from 'next/link';
import { HurrySummarySection } from '@/components/tour/HurrySummarySection';
import { MobileTourBottomBar } from '@/components/tour/MobileTourBottomBar';
import { ResumeTourBanner } from '@/components/tour/ResumeTourBanner';
import { SceneMotionController } from '@/components/tour/SceneMotionController';
import { SiteFooter } from '@/components/tour/SiteFooter';
import { SiteHeader } from '@/components/tour/SiteHeader';
import { TourStopSection } from '@/components/tour/TourStopSection';
import { VisitMapNav } from '@/components/tour/VisitMapNav';
import { getHurrySummaryData } from '@/tour/hurrySummaryService';
import { getPublishedTourStops } from '@/tour/tourRepository';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [stops, hurrySummary] = await Promise.all([
    getPublishedTourStops(),
    getHurrySummaryData(),
  ]);

  return (
    <>
      <SiteHeader visitMapHref="#visit-map" hurryHref="#hurry-summary" />
      <SceneMotionController totalScenes={Math.max(1, stops.length)} />
      <ResumeTourBanner stops={stops} isHomepage />

      <main id="main-content" className="storyboard-main">
        <div
          className="storyboard-track"
          aria-label="Eedhal Arakkattalai 8-Scene Documentary Tour"
        >
          {stops.map((stop) => (
            <TourStopSection
              key={stop.slug}
              stop={stop}
              layoutVariant="storyboard"
              headingLevel={stop.stopNumber === 1 ? 'h1' : 'h2'}
            />
          ))}
        </div>

        <section
          aria-label="Practical Navigation and Visit Map"
          className="practical-nav-band stack-lg"
        >
          <HurrySummarySection summary={hurrySummary} />

          <VisitMapNav stops={stops} isHomepage />

          <div className="container practical-quick-links">
            <div className="practical-quick-copy">
              <span className="emc-eyebrow">
                <span className="emc-eyebrow-dot" aria-hidden="true" />
                PRACTICAL TRUST NAVIGATION
              </span>
              <h2>Explore directly without scrolling the film</h2>
              <p>
                Jump straight to verified trust activities, audited accounts,
                public documents, and donation support.
              </p>
            </div>
            <div className="actions">
              <Link href="/give" className="btn btn-primary btn-split">
                <span>Donate Now</span>
                <span className="btn-arrow-chip" aria-hidden="true">
                  &rarr;
                </span>
              </Link>
              <Link href="/work" className="btn btn-secondary">
                Activities
              </Link>
              <Link href="/gallery" className="btn btn-secondary">
                Gallery
              </Link>
              <Link href="/accounts" className="btn btn-secondary">
                Accounts
              </Link>
              <Link href="/contact" className="btn btn-secondary">
                Contact
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MobileTourBottomBar stops={stops} isHomepage />
      <SiteFooter />
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MobileTourBottomBar } from '@/components/tour/MobileTourBottomBar';
import { ResumeTourBanner } from '@/components/tour/ResumeTourBanner';
import { SiteFooter } from '@/components/tour/SiteFooter';
import { SiteHeader } from '@/components/tour/SiteHeader';
import { TourStopSection } from '@/components/tour/TourStopSection';
import { VisitMapNav } from '@/components/tour/VisitMapNav';
import {
  getPublishedTourStopBySlug,
  getPublishedTourStops,
} from '@/tour/tourRepository';

export const dynamic = 'force-dynamic';

export interface VisitStopPageProps {
  params: Promise<{ stop: string }>;
}

export async function generateMetadata({
  params,
}: VisitStopPageProps): Promise<Metadata> {
  const { stop: stopSlug } = await params;
  const stop = await getPublishedTourStopBySlug(stopSlug);

  if (!stop) {
    return {
      title: 'Stop Not Found — Eedhal Trust',
    };
  }

  return {
    title: `${stop.title} (Stop ${stop.stopNumber} of ${stop.totalStops}) — Eedhal Trust`,
    description: `${stop.locationLabel}: ${stop.activitySummary}`,
  };
}

export default async function VisitStopPage({ params }: VisitStopPageProps) {
  const { stop: stopSlug } = await params;
  const stops = await getPublishedTourStops();
  const currentStop = stops.find((item) => item.slug === stopSlug);

  if (!currentStop) {
    notFound();
  }

  return (
    <>
      <SiteHeader visitMapHref="/#visit-map" hurryHref="/#hurry-summary" />
      <ResumeTourBanner
        stops={stops}
        activeSlug={currentStop.slug}
        isHomepage={false}
      />

      <main id="main-content" className="container stack-lg">
        <div className="actions" aria-label="Breadcrumb">
          <Link href="/" className="btn btn-secondary">
            &larr; All {stops.length} Guided Tour Stops
          </Link>
        </div>

        <TourStopSection
          stop={currentStop}
          showSequentialNav
          headingLevel="h1"
        />

        <VisitMapNav
          stops={stops}
          activeSlug={currentStop.slug}
          isHomepage={false}
        />
      </main>

      <MobileTourBottomBar
        stops={stops}
        activeSlug={currentStop.slug}
        isHomepage={false}
      />
      <SiteFooter />
    </>
  );
}

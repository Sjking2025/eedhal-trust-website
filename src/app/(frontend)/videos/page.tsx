import type { Metadata } from 'next';
import Link from 'next/link';
import { PrivacyVideoCard } from '@/components/gallery/PrivacyVideoCard';
import { SiteFooter } from '@/components/tour/SiteFooter';
import { SiteHeader } from '@/components/tour/SiteHeader';
import { getPublishedGalleryData } from '@/media/galleryRepository';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Documentary Videos — Eedhal Trust',
  description:
    'Watch tap-to-load privacy-enhanced documentary clips and captioned field stories from Eedhal Trust.',
};

export default async function VideosPage() {
  const { videos } = await getPublishedGalleryData();

  return (
    <>
      <SiteHeader visitMapHref="/#visit-map" hurryHref="/#hurry-summary" />

      <main id="main-content" className="container stack-lg gallery-page-main">
        <header className="hero emc-dot-grid stack-md">
          <span className="emc-eyebrow">
            <span className="emc-eyebrow-dot" aria-hidden="true" />
            PRIVACY-ENHANCED DOCUMENTARY ROOM &bull; SCENE 22
          </span>
          <h1>Some stories are better experienced.</h1>
          <p className="lead">
            Videos load only when you tap Play, use privacy-enhanced
            youtube-nocookie.com embeds or compact (&lt;= 3 MB) local clips,
            and always include accessible captions.
          </p>
          <div className="actions">
            <Link href="/gallery" className="btn btn-secondary">
              &larr; Browse Photo Gallery
            </Link>
            <Link href="/give" className="btn btn-primary btn-split">
              <span>Support the Next Chapter</span>
              <span className="btn-arrow-chip" aria-hidden="true">
                &rarr;
              </span>
            </Link>
          </div>
        </header>

        <section aria-labelledby="videos-list-heading" className="stack-md">
          <h2 id="videos-list-heading">
            Published Documentary Clips ({videos.length})
          </h2>
          {videos.length === 0 ? (
            <div className="card">
              <p>No consented documentary videos are currently published.</p>
            </div>
          ) : (
            <div className="gallery-video-grid">
              {videos.map((video) => (
                <PrivacyVideoCard key={video.id} video={video} />
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

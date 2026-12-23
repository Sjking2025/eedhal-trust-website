import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/tour/SiteFooter';
import { SiteHeader } from '@/components/tour/SiteHeader';
import { AccessibleLightbox } from '@/components/gallery/AccessibleLightbox';
import { getPublishedGalleryData } from '@/media/galleryRepository';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Consent-Verified Photo Gallery — Eedhal Trust',
  description:
    'Browse consent-verified photography albums across Eedhal Trust temple restorations, Daily Annadhanam service, and community care.',
};

export interface GalleryPageProps {
  searchParams?: Promise<{ photo?: string }>;
}

export default async function GalleryPage({ searchParams }: GalleryPageProps) {
  const [{ albums, photos }, resolvedSearch] = await Promise.all([
    getPublishedGalleryData(),
    searchParams ?? Promise.resolve<{ photo?: string }>({}),
  ]);

  return (
    <>
      <SiteHeader visitMapHref="/#visit-map" hurryHref="/#hurry-summary" />

      <main id="main-content" className="container stack-lg gallery-page-main">
        <header className="hero emc-dot-grid stack-md">
          <span className="emc-eyebrow">
            <span className="emc-eyebrow-dot" aria-hidden="true" />
            CONSENT-GATED ARCHIVE &bull; SCENE 20–21
          </span>
          <h1>Moments that tell our story.</h1>
          <p className="lead">
            Every photograph shown here carries recorded participant or guardian
            consent, stripped EXIF/GPS metadata, and accessible descriptions.
          </p>
          <div className="actions">
            <Link href="/videos" className="btn btn-primary btn-split">
              <span>Watch Documentary Videos</span>
              <span className="btn-arrow-chip" aria-hidden="true">
                &rarr;
              </span>
            </Link>
            <Link href="/give" className="btn btn-secondary">
              Support the Next Chapter
            </Link>
          </div>
        </header>

        <section aria-labelledby="albums-heading" className="stack-md">
          <h2 id="albums-heading">Published Albums ({albums.length})</h2>
          <div className="gallery-album-grid">
            {albums.map((album) => {
              const count = photos.filter((p) => p.albumSlug === album.slug).length;
              return (
                <article key={album.slug} className="card gallery-album-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={album.coverImageUrl}
                    alt={album.coverImageAlt}
                    className="gallery-album-cover"
                    loading="lazy"
                  />
                  <div className="gallery-album-body">
                    <span className="emc-eyebrow tabular-nums">
                      {album.activityTag} &bull; {count}{' '}
                      {count === 1 ? 'photo' : 'photos'}
                    </span>
                    <h3>{album.title}</h3>
                    <p>{album.description}</p>
                    <div className="actions">
                      <Link
                        href={`/gallery/${album.slug}`}
                        className="btn btn-primary btn-split"
                      >
                        <span>Open album</span>
                        <span className="btn-arrow-chip" aria-hidden="true">
                          &rarr;
                        </span>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="all-photos-heading" className="stack-md">
          <h2 id="all-photos-heading">
            All Consented Photographs ({photos.length})
          </h2>
          <AccessibleLightbox
            albumSlug={albums[0]?.slug ?? 'temple-restoration'}
            photos={photos}
            initialPhotoId={resolvedSearch.photo ?? null}
          />
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

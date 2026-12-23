import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AlbumGalleryView } from '@/components/gallery/AlbumGalleryView';
import { SiteFooter } from '@/components/tour/SiteFooter';
import { SiteHeader } from '@/components/tour/SiteHeader';
import { getPublishedGalleryData } from '@/media/galleryRepository';

export const dynamic = 'force-dynamic';

export interface AlbumPageProps {
  params: Promise<{ album: string }>;
  searchParams?: Promise<{ photo?: string }>;
}

export async function generateMetadata({
  params,
}: AlbumPageProps): Promise<Metadata> {
  const { album: albumSlug } = await params;
  const { albums } = await getPublishedGalleryData();
  const album = albums.find((a) => a.slug === albumSlug);

  if (!album) {
    return {
      title: 'Album Not Found — Eedhal Trust',
    };
  }

  return {
    title: `${album.title} — Gallery — Eedhal Trust`,
    description: album.description,
  };
}

export default async function GalleryAlbumPage({
  params,
  searchParams,
}: AlbumPageProps) {
  const [{ album: albumSlug }, { albums, photos }, resolvedSearch] =
    await Promise.all([
      params,
      getPublishedGalleryData(),
      searchParams ?? Promise.resolve<{ photo?: string }>({}),
    ]);

  const album = albums.find((a) => a.slug === albumSlug);
  if (!album) {
    notFound();
  }

  const albumPhotos = photos.filter((photo) => photo.albumSlug === album.slug);

  return (
    <>
      <SiteHeader visitMapHref="/#visit-map" hurryHref="/#hurry-summary" />

      <main id="main-content" className="container gallery-page-main">
        <AlbumGalleryView
          album={album}
          photos={albumPhotos}
          initialPhotoId={resolvedSearch.photo ?? null}
        />
      </main>

      <SiteFooter />
    </>
  );
}

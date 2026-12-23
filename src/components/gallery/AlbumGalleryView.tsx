import Link from 'next/link';
import type { GalleryAlbum, GalleryMediaItem } from '@/media/mediaTypes';
import { AccessibleLightbox } from './AccessibleLightbox';

export interface AlbumGalleryViewProps {
  album: GalleryAlbum;
  photos: readonly GalleryMediaItem[];
  initialPhotoId?: string | null;
}

/**
 * Displays a single consent-verified album header and its interactive AccessibleLightbox grid.
 */
export function AlbumGalleryView({
  album,
  photos,
  initialPhotoId,
}: AlbumGalleryViewProps) {
  return (
    <div className="stack-lg">
      <div className="actions">
        <Link href="/gallery" className="btn btn-secondary">
          &larr; All Photo Albums
        </Link>
        <Link href="/videos" className="btn btn-secondary">
          Watch Documentary Videos
        </Link>
      </div>

      <header className="hero emc-dot-grid stack-md">
        <span className="emc-eyebrow">
          <span className="emc-eyebrow-dot" aria-hidden="true" />
          <span className="tabular-nums">
            {album.activityTag} &bull; {photos.length}{' '}
            {photos.length === 1 ? 'photo' : 'photos'}
          </span>
        </span>
        <h1>{album.title}</h1>
        <p className="lead">{album.description}</p>
        <p className="tour-stop-cost">
          <strong>Location:</strong> {album.locationLabel}
          {album.eventDate ? ` • ${album.eventDate}` : ''}
        </p>
      </header>

      {photos.length === 0 ? (
        <div className="card">
          <p>
            No consented photos are currently published inside this album.
          </p>
        </div>
      ) : (
        <AccessibleLightbox
          albumSlug={album.slug}
          photos={photos}
          initialPhotoId={initialPhotoId}
        />
      )}
    </div>
  );
}

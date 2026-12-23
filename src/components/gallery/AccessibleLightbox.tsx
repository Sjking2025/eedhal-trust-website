'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GalleryMediaItem } from '@/media/mediaTypes';

export interface AccessibleLightboxProps {
  albumSlug: string;
  photos: readonly GalleryMediaItem[];
  initialPhotoId?: string | null;
}

/**
 * Builds AVIF and WebP responsive `srcSet` strings from generated derivatives when present.
 */
function buildFormatSrcSet(
  item: GalleryMediaItem,
  format: 'avif' | 'webp',
): string | undefined {
  const matches = item.derivatives.filter((d) => d.format === format);
  if (matches.length === 0) {
    return undefined;
  }
  return matches.map((d) => `${d.url} ${d.width}w`).join(', ');
}

/**
 * Accessible consent-gated gallery grid + full-screen lightbox supporting
 * keyboard Arrows, Escape, touch swipe, shareable `?photo={id}` deep links,
 * and focal-point cropping (`object-position`).
 */
export function AccessibleLightbox({
  albumSlug,
  photos,
  initialPhotoId = null,
}: AccessibleLightboxProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(() => {
    if (!initialPhotoId) {
      return null;
    }
    const found = photos.findIndex((p) => p.id === initialPhotoId);
    return found >= 0 ? found : null;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const activePhoto =
    activeIndex !== null ? (photos[activeIndex] ?? null) : null;

  const syncQueryParam = useCallback(
    (photoId: string | null) => {
      if (typeof window === 'undefined') {
        return;
      }
      const url = new URL(window.location.href);
      if (photoId) {
        url.searchParams.set('photo', photoId);
      } else {
        url.searchParams.delete('photo');
      }
      window.history.replaceState({}, '', url.toString());
    },
    [],
  );

  const openAt = useCallback(
    (index: number) => {
      const target = photos[index];
      if (!target) {
        return;
      }
      setActiveIndex(index);
      setCopiedId(null);
      syncQueryParam(target.id);
    },
    [photos, syncQueryParam],
  );

  const close = useCallback(() => {
    setActiveIndex(null);
    setCopiedId(null);
    syncQueryParam(null);
  }, [syncQueryParam]);

  const showPrev = useCallback(() => {
    if (activeIndex === null || photos.length === 0) {
      return;
    }
    const nextIdx = (activeIndex - 1 + photos.length) % photos.length;
    openAt(nextIdx);
  }, [activeIndex, openAt, photos.length]);

  const showNext = useCallback(() => {
    if (activeIndex === null || photos.length === 0) {
      return;
    }
    const nextIdx = (activeIndex + 1) % photos.length;
    openAt(nextIdx);
  }, [activeIndex, openAt, photos.length]);

  useEffect(() => {
    if (activeIndex === null) {
      return;
    }

    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        showPrev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        showNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, close, showNext, showPrev]);

  return (
    <>
      <div className="gallery-photo-grid" aria-label="Consented photo gallery">
        {photos.map((photo, index) => {
          const avifSet = buildFormatSrcSet(photo, 'avif');
          const webpSet = buildFormatSrcSet(photo, 'webp');
          const objectPosition = `${Math.round(photo.focalPoint.x * 100)}% ${Math.round(photo.focalPoint.y * 100)}%`;
          const shareHref = `/gallery/${albumSlug}?photo=${encodeURIComponent(photo.id)}`;

          return (
            <figure key={photo.id} className="card gallery-photo-card">
              <Link
                href={shareHref}
                className="gallery-photo-trigger"
                aria-label={`Inspect ${photo.title}`}
                onClick={(event) => {
                  event.preventDefault();
                  openAt(index);
                }}
              >
                <picture>
                  {avifSet ? <source type="image/avif" srcSet={avifSet} /> : null}
                  {webpSet ? <source type="image/webp" srcSet={webpSet} /> : null}
                  <img
                    src={photo.imageUrl}
                    alt={photo.altText}
                    className="gallery-photo-thumb"
                    style={{ objectPosition }}
                    loading="lazy"
                  />
                </picture>
              </Link>
              <figcaption className="gallery-photo-caption">
                <h3>{photo.title}</h3>
                <p>{photo.caption}</p>
                <div className="gallery-photo-meta">
                  <span className="emc-eyebrow tabular-nums">
                    Consent Recorded
                  </span>
                  <Link href={shareHref} className="visit-map-page-link">
                    Share link
                  </Link>
                </div>
              </figcaption>
            </figure>
          );
        })}
      </div>

      {activePhoto ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Photo lightbox: ${activePhoto.title}`}
          className="lightbox-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              close();
            }
          }}
          onTouchStart={(event) => {
            touchStartXRef.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const startX = touchStartXRef.current;
            const endX = event.changedTouches[0]?.clientX ?? null;
            touchStartXRef.current = null;
            if (startX === null || endX === null) {
              return;
            }
            const deltaX = endX - startX;
            if (deltaX > 45) {
              showPrev();
            } else if (deltaX < -45) {
              showNext();
            }
          }}
        >
          <div className="lightbox-panel">
            <div className="lightbox-toolbar">
              <span className="tabular-nums lightbox-counter">
                {(activeIndex ?? 0) + 1} / {photos.length} &bull;{' '}
                {activePhoto.title}
              </span>
              <div className="lightbox-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    const sharePath = `/gallery/${albumSlug}?photo=${encodeURIComponent(activePhoto.id)}`;
                    if (
                      typeof navigator !== 'undefined' &&
                      navigator.clipboard?.writeText
                    ) {
                      void navigator.clipboard
                        .writeText(`${window.location.origin}${sharePath}`)
                        .catch(() => undefined);
                    }
                    setCopiedId(activePhoto.id);
                  }}
                >
                  {copiedId === activePhoto.id ? 'Link copied' : 'Copy share link'}
                </button>
                <button
                  ref={closeBtnRef}
                  type="button"
                  className="btn btn-primary"
                  aria-label="Close lightbox"
                  onClick={close}
                >
                  Close (Esc)
                </button>
              </div>
            </div>

            <div className="lightbox-stage">
              <button
                type="button"
                className="btn btn-secondary lightbox-step-btn"
                aria-label="Previous photo"
                onClick={showPrev}
              >
                &larr; Prev
              </button>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePhoto.imageUrl}
                alt={activePhoto.altText}
                className="lightbox-full-img"
              />

              <button
                type="button"
                className="btn btn-secondary lightbox-step-btn"
                aria-label="Next photo"
                onClick={showNext}
              >
                Next &rarr;
              </button>
            </div>

            <p className="lightbox-caption">{activePhoto.caption}</p>
          </div>
        </div>
      ) : null}
    </>
  );
}

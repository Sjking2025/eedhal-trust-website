'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { MAX_GATE_CLIP_SECONDS } from '@/tour/tourTypes';

export interface GateClipProps {
  fallbackStillUrl: string;
  fallbackStillAlt: string;
  videoClipUrl?: string | null;
  videoDurationSeconds?: number | null;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined;
  }
  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  mediaQuery.addEventListener('change', callback);
  return () => mediaQuery.removeEventListener('change', callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

/**
 * Progressive-enhancement Gate media slot (`<= 8s`, muted, pauses off-screen via
 * IntersectionObserver, and renders the fallback still under reduced motion or no-JS).
 */
export function GateClip({
  fallbackStillUrl,
  fallbackStillAlt,
  videoClipUrl,
  videoDurationSeconds,
}: GateClipProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );

  const boundedDuration =
    typeof videoDurationSeconds === 'number' &&
    Number.isFinite(videoDurationSeconds) &&
    videoDurationSeconds > 0
      ? Math.min(videoDurationSeconds, MAX_GATE_CLIP_SECONDS)
      : MAX_GATE_CLIP_SECONDS;

  const hasEligibleClip =
    Boolean(videoClipUrl?.trim()) &&
    (videoDurationSeconds == null ||
      videoDurationSeconds <= MAX_GATE_CLIP_SECONDS);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !hasEligibleClip) {
      return;
    }

    if (prefersReducedMotion) {
      videoEl.pause();
      return;
    }

    if (typeof IntersectionObserver !== 'function') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        if (entry.isIntersecting && !prefersReducedMotion) {
          void videoEl.play().catch(() => undefined);
        } else {
          videoEl.pause();
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(videoEl);
    return () => observer.disconnect();
  }, [hasEligibleClip, prefersReducedMotion]);

  const showVideo = hasEligibleClip && !prefersReducedMotion;

  return (
    <figure
      className="gate-media-frame"
      data-max-duration-seconds={String(MAX_GATE_CLIP_SECONDS)}
      data-duration-seconds={String(boundedDuration)}
    >
      {showVideo ? (
        <>
          <video
            ref={videoRef}
            className="tour-stop-still"
            src={videoClipUrl ?? undefined}
            poster={fallbackStillUrl}
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={fallbackStillAlt}
            data-max-duration-seconds={String(MAX_GATE_CLIP_SECONDS)}
            onTimeUpdate={(event) => {
              const target = event.currentTarget;
              if (target.currentTime >= MAX_GATE_CLIP_SECONDS) {
                target.currentTime = 0;
              }
            }}
          />
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fallbackStillUrl}
              alt={fallbackStillAlt}
              className="tour-stop-still"
            />
          </noscript>
        </>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={fallbackStillUrl}
          alt={fallbackStillAlt}
          className="tour-stop-still"
          loading="eager"
        />
      )}
    </figure>
  );
}

'use client';

import Link from 'next/link';
import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  clearTourResumeState,
  formatResumePromptLabel,
  readTourResumeState,
  TOUR_RESUME_STORAGE_KEY,
} from '@/tour/tourResumeStorage';
import type { PublishedTourStop } from '@/tour/tourTypes';

export interface ResumeTourBannerProps {
  stops: readonly PublishedTourStop[];
  /** Current standalone route stop slug when viewing `/visit/{stop}`. */
  activeSlug?: string;
  /** True on homepage so primary resume jumps directly to `#slug`. */
  isHomepage?: boolean;
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

function getStorageRawSnapshot(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(TOUR_RESUME_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getStorageServerSnapshot(): string | null {
  return null;
}

/**
 * Non-blocking return banner shown when valid < 30-day saved tour progress exists.
 */
export function ResumeTourBanner({
  stops,
  activeSlug,
  isHomepage = true,
}: ResumeTourBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const rawStoredValue = useSyncExternalStore(
    subscribeStorage,
    getStorageRawSnapshot,
    getStorageServerSnapshot,
  );

  const savedState = useMemo(() => {
    if (dismissed || !rawStoredValue) {
      return null;
    }
    const candidate = readTourResumeState(stops);
    return candidate && candidate.slug !== activeSlug ? candidate : null;
  }, [activeSlug, dismissed, rawStoredValue, stops]);

  if (!savedState) {
    return null;
  }

  const targetHref = isHomepage
    ? `#${savedState.slug}`
    : `/visit/${savedState.slug}`;
  const label = formatResumePromptLabel(savedState.title);

  return (
    <aside
      role="region"
      aria-label="Resume guided tour"
      className="resume-tour-banner"
    >
      <div className="container resume-banner-inner">
        <span className="resume-banner-text">
          Welcome back &mdash; resume Stop {savedState.stopNumber} of{' '}
          {stops.length}:
        </span>
        <div className="resume-banner-actions">
          <Link href={targetHref} className="btn btn-primary btn-split">
            <span>{label}</span>
            <span className="btn-arrow-chip" aria-hidden="true">
              &rarr;
            </span>
          </Link>
          <button
            type="button"
            className="btn btn-secondary resume-dismiss-btn"
            aria-label="Dismiss resume prompt"
            onClick={() => {
              clearTourResumeState();
              setDismissed(true);
            }}
          >
            Dismiss
          </button>
        </div>
      </div>
    </aside>
  );
}

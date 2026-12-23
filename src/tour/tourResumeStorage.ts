import type { PublishedTourStop } from './tourTypes';

export const TOUR_RESUME_STORAGE_KEY = 'eedhal_tour_resume_v1';
export const TOUR_RESUME_TTL_DAYS = 30;
export const TOUR_RESUME_TTL_MS = TOUR_RESUME_TTL_DAYS * 24 * 60 * 60 * 1000;

export interface TourResumeState {
  slug: string;
  title: string;
  stopNumber: number;
  savedAtMs: number;
}

export interface StorageWriter {
  setItem(key: string, value: string): void;
}

export interface StorageReader {
  getItem(key: string): string | null;
  removeItem(key: string): void;
}

function getDefaultBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Formats the non-blocking return prompt label ("Continue from the work rooms").
 */
export function formatResumePromptLabel(title: string): string {
  const normalized = title.trim().toLowerCase();
  return normalized ? `Continue from ${normalized}` : 'Continue guided tour';
}

/**
 * Persists the current guided tour stop locally with a 30-day retention window.
 */
export function saveTourResumeState(
  stop: Pick<PublishedTourStop, 'slug' | 'title' | 'stopNumber'>,
  options?: { storage?: StorageWriter | null; nowMs?: number },
): TourResumeState | null {
  const slug = stop.slug.trim();
  const title = stop.title.trim();
  if (!slug || !title || !Number.isFinite(stop.stopNumber) || stop.stopNumber < 1) {
    return null;
  }

  const storage =
    options?.storage !== undefined ? options.storage : getDefaultBrowserStorage();
  if (!storage) {
    return null;
  }

  const savedAtMs = options?.nowMs ?? Date.now();
  const payload: TourResumeState = {
    slug,
    title,
    stopNumber: Math.trunc(stop.stopNumber),
    savedAtMs,
  };

  try {
    storage.setItem(TOUR_RESUME_STORAGE_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

/**
 * Clears any saved tour resume state cleanly without throwing.
 */
export function clearTourResumeState(options?: {
  storage?: Pick<Storage, 'removeItem'> | null;
}): void {
  const storage =
    options?.storage !== undefined ? options.storage : getDefaultBrowserStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(TOUR_RESUME_STORAGE_KEY);
  } catch {
    // Ignore storage restriction errors cleanly.
  }
}

/**
 * Reads saved tour progress when present, structurally valid, within the 30-day TTL,
 * and still published. Stale or corrupted entries are removed gracefully.
 */
export function readTourResumeState(
  publishedStops: readonly PublishedTourStop[],
  options?: { storage?: StorageReader | null; nowMs?: number },
): TourResumeState | null {
  const storage =
    options?.storage !== undefined ? options.storage : getDefaultBrowserStorage();
  if (!storage) {
    return null;
  }

  let rawValue: string | null = null;
  try {
    rawValue = storage.getItem(TOUR_RESUME_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!rawValue) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(rawValue);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      clearTourResumeState({ storage });
      return null;
    }

    const candidate = parsed as Partial<TourResumeState>;
    const slug = typeof candidate.slug === 'string' ? candidate.slug.trim() : '';
    const savedAtMs = candidate.savedAtMs;
    const stopNumber = candidate.stopNumber;
    const nowMs = options?.nowMs ?? Date.now();

    if (
      !slug ||
      typeof savedAtMs !== 'number' ||
      !Number.isFinite(savedAtMs) ||
      savedAtMs <= 0 ||
      typeof stopNumber !== 'number' ||
      !Number.isFinite(stopNumber) ||
      stopNumber < 1
    ) {
      clearTourResumeState({ storage });
      return null;
    }

    const ageMs = nowMs - savedAtMs;
    if (ageMs < 0 || ageMs > TOUR_RESUME_TTL_MS) {
      clearTourResumeState({ storage });
      return null;
    }

    const matchedStop = publishedStops.find((stop) => stop.slug === slug);
    if (!matchedStop) {
      clearTourResumeState({ storage });
      return null;
    }

    return {
      slug: matchedStop.slug,
      title: matchedStop.title,
      stopNumber: matchedStop.stopNumber,
      savedAtMs,
    };
  } catch {
    clearTourResumeState({ storage });
    return null;
  }
}

/**
 * Canonical 8-stop narrative tour slugs in exact SRS sequence.
 */
export const CANONICAL_STOP_SLUGS = [
  'the-gate',
  'courtyard',
  'work-rooms',
  'the-people',
  'the-corridor',
  'accounts-room',
  'noticeboard',
  'the-front-desk',
] as const;

/**
 * Union of canonical tour stop slug identifiers.
 */
export type CanonicalStopSlug = (typeof CANONICAL_STOP_SLUGS)[number];

/**
 * Maximum permitted duration (in seconds) for an ambient Gate video clip.
 */
export const MAX_GATE_CLIP_SECONDS = 8;

/**
 * Unnormalized tour stop record from static defaults or CMS/data sources.
 */
export interface RawTourStop {
  slug: string;
  order: number;
  title: string;
  locationLabel: string;
  activitySummary: string;
  costContext: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  fallbackStillUrl: string;
  fallbackStillAlt: string;
  videoClipUrl?: string | null;
  videoDurationSeconds?: number | null;
  published: boolean;
}

/**
 * Minimal neighbor link used for sequential tour navigation.
 */
export interface TourStopNeighbor {
  slug: string;
  title: string;
  stopNumber: number;
}

/**
 * Validated, ordered, and published tour stop ready for UI rendering.
 */
export interface PublishedTourStop extends Omit<RawTourStop, 'published'> {
  published: true;
  stopNumber: number;
  totalStops: number;
  prevStop: TourStopNeighbor | null;
  nextStop: TourStopNeighbor | null;
}

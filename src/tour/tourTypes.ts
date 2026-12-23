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
 * Visual surface treatment for each documentary scene in the scrolling storyboard.
 */
export type SceneTheme = 'film' | 'dark' | 'paper' | 'french-green';

/**
 * Maximum permitted duration (in seconds) for an ambient Gate video clip.
 */
export const MAX_GATE_CLIP_SECONDS = 8;

/**
 * Actionable activity vignette rendered inside Scene 05 ("Our Actions") montage.
 */
export interface StoryboardMontageItem {
  title: string;
  location: string;
  imageUrl: string;
  imageAlt: string;
  caption: string;
}

/**
 * Participation option displayed in Scene 07 ("The Invitation").
 */
export interface ParticipationPath {
  label: string;
  href: string;
  emphasis: 'primary' | 'secondary';
}

/**
 * Unnormalized tour stop record from static defaults or CMS/data sources.
 */
export interface RawTourStop {
  slug: string;
  order: number;
  title: string;
  sceneLabel?: string;
  scrollWindowLabel?: string;
  headlineQuote?: string;
  sceneTheme?: SceneTheme;
  locationLabel: string;
  activitySummary: string;
  costContext: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  fallbackStillUrl: string;
  fallbackStillAlt: string;
  secondaryStillUrl?: string | null;
  secondaryStillAlt?: string | null;
  videoClipUrl?: string | null;
  videoDurationSeconds?: number | null;
  montageGallery?: readonly StoryboardMontageItem[];
  participationPaths?: readonly ParticipationPath[];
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
  sceneLabel: string;
  scrollWindowLabel: string;
  headlineQuote: string;
  sceneTheme: SceneTheme;
  stopNumber: number;
  totalStops: number;
  prevStop: TourStopNeighbor | null;
  nextStop: TourStopNeighbor | null;
}

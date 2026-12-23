export const DERIVATIVE_WIDTHS = [400, 800, 1200, 2000] as const;

export type DerivativeWidth = (typeof DERIVATIVE_WIDTHS)[number];

export const DERIVATIVE_FORMATS = ['avif', 'webp'] as const;

export type ImageDerivativeFormat = (typeof DERIVATIVE_FORMATS)[number];

export const CONSENT_STATUSES = [
  'pending',
  'recorded',
  'withdrawn',
  'not_applicable',
] as const;

export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export const MEDIA_KINDS = ['photo', 'video'] as const;

export type MediaKind = (typeof MEDIA_KINDS)[number];

export const VIDEO_SOURCE_KINDS = ['youtube', 'local'] as const;

export type VideoSourceKind = (typeof VIDEO_SOURCE_KINDS)[number];

export const MAX_BULK_PHOTOS = 100;
export const MAX_PHOTO_SIZE_BYTES = 25 * 1024 * 1024;
export const MAX_LOCAL_CLIP_BYTES = 3 * 1024 * 1024;
export const CONSENT_PURGE_DEADLINE_MS = 60 * 60 * 1000;

/**
 * Thrown when media metadata, consent status, or safeguarding checks fail (HTTP 422).
 */
export class MediaValidationError extends Error {
  readonly statusCode = 422;

  constructor(
    message: string,
    public readonly field?: string,
  ) {
    super(message);
    this.name = 'MediaValidationError';
  }
}

export interface FocalPoint {
  /** Normalized horizontal coordinate (`0` left .. `1` right). */
  x: number;
  /** Normalized vertical coordinate (`0` top .. `1` bottom). */
  y: number;
}

export interface MediaDerivativeAsset {
  width: DerivativeWidth;
  format: ImageDerivativeFormat;
  url: string;
}

export interface PublishableMediaCandidate {
  mediaKind: MediaKind;
  altText?: string | null;
  consentStatus?: ConsentStatus | string | null;
  minorDepicted?: boolean | null;
  consentRef?: string | null;
  published?: boolean | null;
  videoSource?: VideoSourceKind | null;
  videoUrl?: string | null;
  clipSizeBytes?: number | null;
  captionsText?: string | null;
  captionsVttUrl?: string | null;
}

export interface GalleryAlbum {
  slug: string;
  title: string;
  description: string;
  activityTag: string;
  eventDate?: string | null;
  locationLabel: string;
  coverImageUrl: string;
  coverImageAlt: string;
  published: boolean;
}

export interface GalleryMediaItem {
  id: string;
  albumSlug: string;
  mediaKind: MediaKind;
  title: string;
  caption: string;
  altText: string;
  consentStatus: ConsentStatus;
  minorDepicted: boolean;
  consentRef?: string | null;
  focalPoint: FocalPoint;
  imageUrl: string;
  derivatives: readonly MediaDerivativeAsset[];
  videoSource?: VideoSourceKind | null;
  videoUrl?: string | null;
  clipSizeBytes?: number | null;
  captionsText?: string | null;
  captionsVttUrl?: string | null;
  durationSeconds?: number | null;
  capturedAt?: string | null;
  published: boolean;
  withdrawnAt?: string | null;
}

export interface GeneratedDerivative {
  width: DerivativeWidth;
  format: ImageDerivativeFormat;
  contentType: 'image/avif' | 'image/webp';
  buffer: Buffer;
  actualWidth: number;
  actualHeight: number;
  hasExif: boolean;
}

export interface TransformImageOptions {
  focalPoint?: Partial<FocalPoint> | null;
  targetAspectRatio?: number;
  widths?: readonly DerivativeWidth[];
  formats?: readonly ImageDerivativeFormat[];
  quality?: number;
}

export interface TransformPipelineResult {
  sourceWidth: number;
  sourceHeight: number;
  originalHadExif: boolean;
  focalPoint: FocalPoint;
  derivatives: readonly GeneratedDerivative[];
}

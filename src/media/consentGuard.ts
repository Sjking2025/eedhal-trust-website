import {
  MAX_LOCAL_CLIP_BYTES,
  MediaValidationError,
  type FocalPoint,
  type GalleryMediaItem,
  type PublishableMediaCandidate,
} from './mediaTypes';

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

/**
 * Clamps normalized admin focal coordinates cleanly into `[0, 1]`, defaulting to center `(0.5, 0.5)`.
 */
export function clampFocalPoint(point?: Partial<FocalPoint> | null): FocalPoint {
  const clampCoord = (raw: unknown): number => {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return 0.5;
    }
    return Math.min(1, Math.max(0, raw));
  };

  return {
    x: clampCoord(point?.x),
    y: clampCoord(point?.y),
  };
}

/**
 * Extracts a YouTube video ID and normalizes it strictly to privacy-enhanced `youtube-nocookie.com` embed URL.
 */
export function toPrivacyEnhancedYouTubeEmbedUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let videoId = '';
  if (host === 'youtu.be') {
    videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
  } else if (parsed.pathname.startsWith('/embed/')) {
    videoId = parsed.pathname.slice('/embed/'.length).split('/')[0] ?? '';
  } else if (parsed.pathname.startsWith('/shorts/')) {
    videoId = parsed.pathname.slice('/shorts/'.length).split('/')[0] ?? '';
  } else {
    videoId = parsed.searchParams.get('v') ?? '';
  }

  if (!YOUTUBE_ID_REGEX.test(videoId)) {
    return null;
  }

  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
}

/**
 * Enforces AC-1 & Juvenile Justice Act §74 safeguarding before any media item can be published
 * in either Payload Admin UI or API routes (HTTP 422 on violation).
 */
export function assertPublishableMedia(
  candidate: PublishableMediaCandidate,
): void {
  if (!candidate.published) {
    return;
  }

  const altText = candidate.altText?.trim() ?? '';
  if (!altText) {
    throw new MediaValidationError(
      'Non-empty altText is required before publishing any photo or video',
      'altText',
    );
  }

  if (candidate.consentStatus !== 'recorded') {
    throw new MediaValidationError(
      'Media cannot be published unless consentStatus is "recorded"',
      'consentStatus',
    );
  }

  if (candidate.minorDepicted && !candidate.consentRef?.trim()) {
    throw new MediaValidationError(
      'Guardian consentRef is required when minors are depicted (Juvenile Justice Act §74)',
      'consentRef',
    );
  }

  if (candidate.mediaKind === 'video') {
    const hasCaptions =
      Boolean(candidate.captionsText?.trim()) ||
      Boolean(candidate.captionsVttUrl?.trim());
    if (!hasCaptions) {
      throw new MediaValidationError(
        'Published videos must include captionsText or captionsVttUrl',
        'captionsText',
      );
    }

    if (candidate.videoSource === 'youtube') {
      const normalized = toPrivacyEnhancedYouTubeEmbedUrl(
        candidate.videoUrl ?? '',
      );
      if (!normalized) {
        throw new MediaValidationError(
          'YouTube videos must resolve to a valid youtube-nocookie.com embed URL',
          'videoUrl',
        );
      }
    } else if (candidate.videoSource === 'local') {
      if (
        typeof candidate.clipSizeBytes !== 'number' ||
        !Number.isFinite(candidate.clipSizeBytes) ||
        candidate.clipSizeBytes <= 0 ||
        candidate.clipSizeBytes > MAX_LOCAL_CLIP_BYTES
      ) {
        throw new MediaValidationError(
          `Local video clips must be <= ${MAX_LOCAL_CLIP_BYTES} bytes (3 MB)`,
          'clipSizeBytes',
        );
      }
    }
  }
}

/**
 * Pure read-time guard guaranteeing unconsented, unpublished, or inaccessible media never leaks to public views.
 */
export function isPubliclyVisibleMediaItem(item: GalleryMediaItem): boolean {
  if (!item.published || item.consentStatus !== 'recorded') {
    return false;
  }
  if (!item.altText.trim()) {
    return false;
  }
  if (item.minorDepicted && !item.consentRef?.trim()) {
    return false;
  }
  return true;
}

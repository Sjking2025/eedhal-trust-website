import { DEFAULT_TOUR_STOPS, normalizePublishedTourStops } from './tourStopsData';
import type { PublishedTourStop, RawTourStop } from './tourTypes';

export interface TourRepositoryOptions {
  /** Overrides stop list directly (useful for testing or SSR previews). */
  rawStops?: readonly RawTourStop[];
  /** Custom CMS loader returning raw stops, or `null` to use static defaults. */
  loadFromCms?: () => Promise<readonly RawTourStop[] | null>;
}

function mapCmsDocToRawStop(doc: Record<string, unknown>): RawTourStop {
  const theme = doc.sceneTheme;
  const validTheme =
    theme === 'film' ||
    theme === 'dark' ||
    theme === 'paper' ||
    theme === 'french-green'
      ? theme
      : undefined;

  return {
    slug: String(doc.slug ?? ''),
    order: Number(doc.order ?? 999),
    title: String(doc.title ?? ''),
    sceneLabel:
      typeof doc.sceneLabel === 'string' ? doc.sceneLabel : undefined,
    scrollWindowLabel:
      typeof doc.scrollWindowLabel === 'string'
        ? doc.scrollWindowLabel
        : undefined,
    headlineQuote:
      typeof doc.headlineQuote === 'string' ? doc.headlineQuote : undefined,
    sceneTheme: validTheme,
    locationLabel: String(doc.locationLabel ?? ''),
    activitySummary: String(doc.activitySummary ?? ''),
    costContext: String(doc.costContext ?? ''),
    body: String(doc.body ?? ''),
    ctaLabel: String(doc.ctaLabel ?? 'Learn more'),
    ctaHref: String(doc.ctaHref ?? '/'),
    fallbackStillUrl: String(doc.fallbackStillUrl ?? ''),
    fallbackStillAlt: String(doc.fallbackStillAlt ?? ''),
    videoClipUrl:
      typeof doc.videoClipUrl === 'string' ? doc.videoClipUrl : null,
    videoDurationSeconds:
      typeof doc.videoDurationSeconds === 'number'
        ? doc.videoDurationSeconds
        : null,
    published: Boolean(doc.published),
  };
}

async function queryPayloadTourStops(): Promise<readonly RawTourStop[] | null> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const payloadSecret = process.env.PAYLOAD_SECRET?.trim();
  if (!databaseUrl || !payloadSecret) {
    return null;
  }

  try {
    const [{ getPayload }, configMod] = await Promise.all([
      import('payload'),
      import('@payload-config'),
    ]);
    const payload = await getPayload({ config: configMod.default });
    const result = await payload.find({
      collection: 'tour-stops',
      limit: 50,
      sort: 'order',
      overrideAccess: true,
    });

    if (!result.docs || result.docs.length === 0) {
      return null;
    }

    return result.docs.map((doc) =>
      mapCmsDocToRawStop(doc as unknown as Record<string, unknown>),
    );
  } catch {
    return null;
  }
}

/**
 * Loads, filters, and sequentially numbers published guided tour stops.
 * Reads from Payload CMS (`tour-stops`) when configured and seeded, falling back
 * to `DEFAULT_TOUR_STOPS` in unconfigured or pre-migration environments.
 */
export async function getPublishedTourStops(
  options: TourRepositoryOptions = {},
): Promise<PublishedTourStop[]> {
  if (options.rawStops !== undefined) {
    return normalizePublishedTourStops(options.rawStops);
  }

  const cmsStops = options.loadFromCms
    ? await options.loadFromCms()
    : await queryPayloadTourStops();

  const source = cmsStops !== null ? cmsStops : DEFAULT_TOUR_STOPS;
  return normalizePublishedTourStops(source);
}

/**
 * Resolves a single published stop by slug, returning `null` when unpublished or unknown.
 */
export async function getPublishedTourStopBySlug(
  slug: string,
  options: TourRepositoryOptions = {},
): Promise<PublishedTourStop | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) {
    return null;
  }

  const stops = await getPublishedTourStops(options);
  return stops.find((stop) => stop.slug === cleanSlug) ?? null;
}

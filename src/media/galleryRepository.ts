import {
  clampFocalPoint,
  isPubliclyVisibleMediaItem,
  toPrivacyEnhancedYouTubeEmbedUrl,
} from './consentGuard';
import type {
  ConsentStatus,
  GalleryAlbum,
  GalleryMediaItem,
} from './mediaTypes';

export const DEFAULT_GALLERY_ALBUMS: readonly GalleryAlbum[] = [
  {
    slug: 'temple-restoration',
    title: 'Sidhalamadaindha Kovilgal Meetka (Temple Restoration)',
    description:
      'Sanctum masonry care, gopuram stabilization, perimeter clearing, and Kumbabhishekam preparation across rural Tamil Nadu shrines.',
    activityTag: 'Temple Restoration',
    eventDate: '2026-11',
    locationLabel: 'Rural Shrines • Tamil Nadu',
    coverImageUrl: '/assets/images/temple-restoration.jpg',
    coverImageAlt:
      'Ancient village stone temple mandapam undergoing structural restoration',
    published: true,
  },
  {
    slug: 'daily-annadhanam',
    title: 'Daily Annadhanam & Nithya Deepam Seva',
    description:
      'Morning kitchen preparation, freshly served midday meals for 100+ guests daily, and evening Nithya Deepam lamp lighting.',
    activityTag: 'Daily Annadhanam',
    eventDate: '2026-12',
    locationLabel: 'Eedhal Campus & Village Shrines',
    coverImageUrl: '/assets/images/daily-annadhanam.jpg',
    coverImageAlt:
      'Traditional midday Annadhanam meals served daily to elders and devotees',
    published: true,
  },
  {
    slug: 'community-education',
    title: 'Community Corridor & Uzhavara Pani',
    description:
      'Weekend temple-cleaning volunteers and seasonal study-kit distributions coordinated with local families.',
    activityTag: 'Community Care',
    eventDate: '2026-12',
    locationLabel: 'Neighbouring Village Hamlets • Tamil Nadu',
    coverImageUrl: '/assets/images/activity-education.jpg',
    coverImageAlt:
      'Rural students holding school notebooks provided with guardian-recorded consent',
    published: true,
  },
];

export const DEFAULT_GALLERY_ITEMS: readonly GalleryMediaItem[] = [
  {
    id: 'photo-temple-mandapam',
    albumSlug: 'temple-restoration',
    mediaKind: 'photo',
    title: 'Restored Mandapam Courtyard',
    caption: 'Structural stone clearing ahead of consecration.',
    altText: 'Ancient village temple mandapam courtyard with carved stone pillars',
    consentStatus: 'recorded',
    minorDepicted: false,
    focalPoint: { x: 0.5, y: 0.45 },
    imageUrl: '/assets/images/temple-restoration.jpg',
    derivatives: [],
    capturedAt: '2026-11-18',
    published: true,
  },
  {
    id: 'photo-shrine-entrance',
    albumSlug: 'temple-restoration',
    mediaKind: 'photo',
    title: 'Village Shrine Gopuram Threshold',
    caption: 'Morning light across the restored gopuram entry.',
    altText: 'Restored rural Tamil Nadu temple gopuram entrance at sunrise',
    consentStatus: 'recorded',
    minorDepicted: false,
    focalPoint: { x: 0.5, y: 0.4 },
    imageUrl: '/assets/images/hero-temple.jpg',
    derivatives: [],
    capturedAt: '2026-11-22',
    published: true,
  },
  {
    id: 'photo-daily-annadhanam',
    albumSlug: 'daily-annadhanam',
    mediaKind: 'photo',
    title: 'Midday Annadhanam Service (100+ Meals)',
    caption: 'Warm traditional midday meals served cleanly to over 100 people.',
    altText: 'Volunteers serving freshly cooked Daily Annadhanam meals cleanly',
    consentStatus: 'recorded',
    minorDepicted: false,
    focalPoint: { x: 0.52, y: 0.5 },
    imageUrl: '/assets/images/daily-annadhanam.jpg',
    derivatives: [],
    capturedAt: '2026-12-02',
    published: true,
  },
  {
    id: 'photo-nithya-deepam',
    albumSlug: 'daily-annadhanam',
    mediaKind: 'photo',
    title: 'Nithya Deepam Brass Sanctum Lamps',
    caption: 'Daily gingelly oil lamps tended by village caretakers.',
    altText: 'Lit brass oil lamps for Nithya Deepam seva inside a restored village shrine',
    consentStatus: 'recorded',
    minorDepicted: false,
    focalPoint: { x: 0.5, y: 0.5 },
    imageUrl: '/assets/images/nithya-deepam.jpg',
    derivatives: [],
    capturedAt: '2026-12-05',
    published: true,
  },
  {
    id: 'photo-education-corridor',
    albumSlug: 'community-education',
    mediaKind: 'photo',
    title: 'Village School Notebook Distribution',
    caption: 'Annual study supplies shared with recorded guardian consent.',
    altText: 'Students with school notebooks distributed by Eedhal Arakkattalai volunteers',
    consentStatus: 'recorded',
    minorDepicted: true,
    consentRef: 'JJ74-GUARDIAN-2026-014',
    focalPoint: { x: 0.5, y: 0.35 },
    imageUrl: '/assets/images/activity-education.jpg',
    derivatives: [],
    capturedAt: '2026-12-10',
    published: true,
  },
  {
    id: 'video-documentary-annadhanam',
    albumSlug: 'daily-annadhanam',
    mediaKind: 'video',
    title: 'Dawn Kitchen to Midday Service — Documentary Short',
    caption: 'A calm look inside how 100+ daily Annadhanam meals are prepared each morning.',
    altText: 'Thumbnail showing Daily Annadhanam kitchen preparation at dawn',
    consentStatus: 'recorded',
    minorDepicted: false,
    focalPoint: { x: 0.5, y: 0.5 },
    imageUrl: '/assets/images/daily-annadhanam.jpg',
    derivatives: [],
    videoSource: 'youtube',
    videoUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
    captionsText:
      '00:00 At 5:30 AM, rice and lentils are rinsed for Daily Annadhanam. 00:45 Fresh meals are served with dignity to elders and villagers.',
    durationSeconds: 120,
    capturedAt: '2026-12-12',
    published: true,
  },
];

export interface GalleryRepositoryOptions {
  albums?: readonly GalleryAlbum[];
  items?: readonly GalleryMediaItem[];
  loadFromCms?: () => Promise<{
    albums: readonly GalleryAlbum[];
    items: readonly GalleryMediaItem[];
  } | null>;
}

function mapCmsAlbum(doc: Record<string, unknown>): GalleryAlbum {
  return {
    slug: String(doc.slug ?? ''),
    title: String(doc.title ?? ''),
    description: String(doc.description ?? ''),
    activityTag: String(doc.activityTag ?? ''),
    eventDate: typeof doc.eventDate === 'string' ? doc.eventDate : null,
    locationLabel: String(doc.locationLabel ?? ''),
    coverImageUrl: String(doc.coverImageUrl ?? ''),
    coverImageAlt: String(doc.coverImageAlt ?? ''),
    published: Boolean(doc.published),
  };
}

function mapCmsItem(doc: Record<string, unknown>): GalleryMediaItem {
  const rawVideoUrl =
    typeof doc.videoUrl === 'string' ? doc.videoUrl : null;
  const videoSource =
    doc.videoSource === 'youtube' || doc.videoSource === 'local'
      ? doc.videoSource
      : null;

  return {
    id: String(doc.id ?? ''),
    albumSlug: String(doc.albumSlug ?? ''),
    mediaKind: doc.mediaKind === 'video' ? 'video' : 'photo',
    title: String(doc.title ?? ''),
    caption: String(doc.caption ?? ''),
    altText: String(doc.altText ?? ''),
    consentStatus: (doc.consentStatus ?? 'pending') as ConsentStatus,
    minorDepicted: Boolean(doc.minorDepicted),
    consentRef: typeof doc.consentRef === 'string' ? doc.consentRef : null,
    focalPoint: clampFocalPoint({
      x: typeof doc.focalX === 'number' ? doc.focalX : undefined,
      y: typeof doc.focalY === 'number' ? doc.focalY : undefined,
    }),
    imageUrl: String(doc.imageUrl ?? ''),
    derivatives: [],
    videoSource,
    videoUrl:
      videoSource === 'youtube' && rawVideoUrl
        ? toPrivacyEnhancedYouTubeEmbedUrl(rawVideoUrl)
        : rawVideoUrl,
    clipSizeBytes:
      typeof doc.clipSizeBytes === 'number' ? doc.clipSizeBytes : null,
    captionsText:
      typeof doc.captionsText === 'string' ? doc.captionsText : null,
    captionsVttUrl:
      typeof doc.captionsVttUrl === 'string' ? doc.captionsVttUrl : null,
    capturedAt: typeof doc.createdAt === 'string' ? doc.createdAt : null,
    published: Boolean(doc.published),
    withdrawnAt:
      typeof doc.withdrawnAt === 'string' ? doc.withdrawnAt : null,
  };
}

async function queryPayloadGallery(): Promise<{
  albums: readonly GalleryAlbum[];
  items: readonly GalleryMediaItem[];
} | null> {
  if (!process.env.DATABASE_URL?.trim() || !process.env.PAYLOAD_SECRET?.trim()) {
    return null;
  }

  try {
    const [{ getPayload }, configMod] = await Promise.all([
      import('payload'),
      import('@payload-config'),
    ]);
    const payload = await getPayload({ config: configMod.default });
    const [albumRes, itemRes] = await Promise.all([
      payload.find({
        collection: 'media-albums',
        limit: 50,
        overrideAccess: true,
      }),
      payload.find({
        collection: 'media-items',
        limit: 200,
        overrideAccess: true,
      }),
    ]);

    if (albumRes.docs.length === 0 && itemRes.docs.length === 0) {
      return null;
    }

    return {
      albums: albumRes.docs.map((doc) =>
        mapCmsAlbum(doc as unknown as Record<string, unknown>),
      ),
      items: itemRes.docs.map((doc) =>
        mapCmsItem(doc as unknown as Record<string, unknown>),
      ),
    };
  } catch {
    return null;
  }
}

/**
 * Loads strictly consent-recorded, alt-text-verified public albums and media items.
 */
export async function getPublishedGalleryData(
  options: GalleryRepositoryOptions = {},
): Promise<{
  albums: GalleryAlbum[];
  photos: GalleryMediaItem[];
  videos: GalleryMediaItem[];
}> {
  let rawAlbums = options.albums;
  let rawItems = options.items;

  if (!rawAlbums || !rawItems) {
    const cms = options.loadFromCms
      ? await options.loadFromCms()
      : await queryPayloadGallery();
    rawAlbums = rawAlbums ?? cms?.albums ?? DEFAULT_GALLERY_ALBUMS;
    rawItems = rawItems ?? cms?.items ?? DEFAULT_GALLERY_ITEMS;
  }

  const albums = rawAlbums.filter(
    (album) => album.published && Boolean(album.coverImageAlt.trim()),
  );
  const albumSlugs = new Set(albums.map((a) => a.slug));

  const visibleItems = rawItems.filter(
    (item) => albumSlugs.has(item.albumSlug) && isPubliclyVisibleMediaItem(item),
  );

  return {
    albums,
    photos: visibleItems.filter((item) => item.mediaKind === 'photo'),
    videos: visibleItems.filter((item) => item.mediaKind === 'video'),
  };
}

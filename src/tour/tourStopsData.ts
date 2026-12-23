import {
  MAX_GATE_CLIP_SECONDS,
  type PublishedTourStop,
  type RawTourStop,
  type SceneTheme,
} from './tourTypes';

const DEFAULT_SCENE_THEMES: readonly SceneTheme[] = [
  'film',
  'dark',
  'film',
  'french-green',
  'paper',
  'dark',
  'paper',
  'french-green',
];

/**
 * Default 8-stop Eedhal Arakkattalai (Eedhal Trust) cinematic documentary storyboard
 * grounded in authentic trust activities and legacy/data/store.json records.
 */
export const DEFAULT_TOUR_STOPS: readonly RawTourStop[] = [
  {
    slug: 'the-gate',
    order: 1,
    title: 'The gate',
    sceneLabel: '01 / THE BEGINNING',
    scrollWindowLabel: '0–10% scroll',
    headlineQuote: 'A better world begins with a little kindness.',
    sceneTheme: 'film',
    locationLabel: 'Eedhal Arakkattalai • Village Shrine Entrance, Tamil Nadu',
    activitySummary:
      'Every life matters. Every helping hand makes a difference — restoring ancient dilapidated village temples (Sidhalamadaindha Kovilgal Meetka) & serving Daily Annadhanam to 100+ people.',
    costContext:
      '80G & 12A tax-exempt trust seva; open daily Mon–Sun, 7:00 AM – 8:00 PM IST.',
    body: 'Before masonry or meals begin, there is a quiet threshold: a neglected rural shrine, a village elder lighting a single wick, and neighbours deciding not to walk past.',
    ctaLabel: 'Scroll to discover',
    ctaHref: '#courtyard',
    fallbackStillUrl: '/assets/images/hero-temple.jpg',
    fallbackStillAlt:
      'Restored village temple courtyard and gopuram entrance in Tamil Nadu',
    videoClipUrl: null,
    videoDurationSeconds: 6,
    published: true,
  },
  {
    slug: 'courtyard',
    order: 2,
    title: 'The courtyard',
    sceneLabel: '02 / THE REALITY',
    scrollWindowLabel: '10–20% scroll',
    headlineQuote: 'Every life has a story.',
    sceneTheme: 'dark',
    locationLabel: 'Temple Mandapam & Surrounding Villages • Rural Tamil Nadu',
    activitySummary:
      'Every community holds stories, hopes, and dignity. Some need support; some need opportunity; and sometimes all it takes is someone willing to step forward.',
    costContext:
      'Scoped per shrine phase from structural clearing and masonry care to daily Nithya Pooja sustenance.',
    body: 'Across quiet rural hamlets, carved stone mandapams weather under monsoon rain while elders keep watch. Empathy calls us to preserve dignity first — never staged sorrow.',
    ctaLabel: 'Explore restoration work',
    ctaHref: '/work',
    fallbackStillUrl: '/assets/images/temple-restoration.jpg',
    fallbackStillAlt:
      'Ancient stone temple mandapam undergoing careful structural restoration',
    secondaryStillUrl: '/assets/images/hero-temple.jpg',
    secondaryStillAlt:
      'Village shrine perimeter restored for community gathering and worship',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'work-rooms',
    order: 3,
    title: 'The work rooms',
    sceneLabel: '03 / THE RESPONSE',
    scrollWindowLabel: '20–35% scroll',
    headlineQuote: 'Sometimes, a little kindness changes everything.',
    sceneTheme: 'film',
    locationLabel: 'Annadhanam Kitchen & Community Dining Hall • Eedhal Campus',
    activitySummary:
      'Change does not always begin with something grand — sometimes it begins with lighting a woodfire stove at dawn to serve 100+ freshly cooked midday meals.',
    costContext:
      '₹3,500 sponsors one full day of Daily Annadhanam for 100+ elders, devotees, and families in need.',
    body: 'From washing rice before sunrise to serving warm sambar with respectful stillness at noon, small ordinary decisions repeated every day turn quiet care into dependable sustenance.',
    ctaLabel: 'Sponsor a day of meals',
    ctaHref: '/give',
    fallbackStillUrl: '/assets/images/daily-annadhanam.jpg',
    fallbackStillAlt:
      'Freshly cooked traditional Daily Annadhanam midday meals prepared for over 100 people',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'the-people',
    order: 4,
    title: 'The people',
    sceneLabel: '04 / OUR IDENTITY',
    scrollWindowLabel: '35–50% scroll',
    headlineQuote: 'This is Eedhal Arakkattalai.',
    sceneTheme: 'french-green',
    locationLabel: 'Eedhal Arakkattalai (Eedhal Trust) • Guardians & Volunteers',
    activitySummary:
      'Our story, our purpose, our responsibility towards society: rescuing dilapidated temples and nourishing local communities with transparent accountability.',
    costContext:
      'Sustained by village caretakers, Uzhavara Pani volunteers, and dedicated monthly supporters.',
    body: 'A shrine only lives again when people return to its lamps. Caretakers, cooks, masons, and weekend Uzhavara Pani volunteers carry Eedhal Arakkattalai forward together.',
    ctaLabel: 'Meet the people & gallery',
    ctaHref: '/gallery',
    fallbackStillUrl: '/assets/images/nithya-deepam.jpg',
    fallbackStillAlt:
      'Lit brass oil lamps for Nithya Deepam seva tended daily inside a restored village shrine',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'the-corridor',
    order: 5,
    title: 'The corridor',
    sceneLabel: '05 / OUR ACTIONS',
    scrollWindowLabel: '50–68% scroll',
    headlineQuote: 'Our actions speak.',
    sceneTheme: 'paper',
    locationLabel: 'Field Operations • Tamil Nadu Rural Seva Circuit',
    activitySummary:
      'Across restored shrines, midday Annadhanam kitchens, daily deepam lighting, and rural student study kits, every promise shows up on the ground.',
    costContext:
      'Four active seva pillars funded transparently without hidden administrative detours.',
    body: 'Scroll through Eedhal Arakkattalai’s ongoing field chapters — each grounded in a real place, real caretakers, and verifiable community care.',
    ctaLabel: 'See all trust programmes',
    ctaHref: '/work',
    fallbackStillUrl: '/assets/images/activity-education.jpg',
    fallbackStillAlt:
      'Rural students receiving notebooks and school supplies through Eedhal Arakkattalai education support',
    videoClipUrl: null,
    videoDurationSeconds: null,
    montageGallery: [
      {
        title: 'Sidhalamadaindha Kovilgal Meetka',
        location: 'Rural Shrines • Tamil Nadu',
        imageUrl: '/assets/images/temple-restoration.jpg',
        imageAlt: 'Dilapidated village stone temple undergoing conservation',
        caption:
          'Stabilizing neglected sanctums, gopurams, and perimeter stone walls toward Kumbabhishekam readiness.',
      },
      {
        title: 'Daily Annadhanam (100+ Lives)',
        location: 'Eedhal Campus Kitchen',
        imageUrl: '/assets/images/daily-annadhanam.jpg',
        imageAlt: 'Traditional midday Annadhanam meals served daily',
        caption:
          'Freshly prepared, dignified midday nourishment served every single day to 100+ elders and devotees.',
      },
      {
        title: 'Nithya Deepam & Sanctum Care',
        location: 'Revived Village Shrines',
        imageUrl: '/assets/images/nithya-deepam.jpg',
        imageAlt: 'Brass sanctum lamps illuminated with gingelly oil',
        caption:
          'Supplying gingelly oil, wicks, pooja essentials, and caretaker stipends so restored lamps stay lit daily.',
      },
      {
        title: 'Student Study Kits & Corridor Care',
        location: 'Surrounding Village Hamlets',
        imageUrl: '/assets/images/activity-education.jpg',
        imageAlt: 'Rural students supported with notebooks and school essentials',
        caption:
          'Supporting children of rural artisans and temple communities with notebooks, uniforms, and stationery.',
      },
    ],
    published: true,
  },
  {
    slug: 'accounts-room',
    order: 6,
    title: 'Accounts room',
    sceneLabel: '06 / OUR IMPACT',
    scrollWindowLabel: '68–78% scroll',
    headlineQuote: 'Together, we make a difference.',
    sceneTheme: 'dark',
    locationLabel: 'Stewardship Ledger & 80G Audit Room',
    activitySummary:
      'Every effort has a story and every contribution has a measurable trail — isolated cause funds, FIFO double-entry bookkeeping, and instant 80G compliance.',
    costContext:
      '100+ meals served daily • 3,000+ monthly meals • 4 active field programmes • 100% double-entry ledger isolation.',
    body: 'Impact here is never vague. Each rupee enters an immutable PostgreSQL double-entry ledger mapped sequentially to verified field vouchers and Pre-ARN tax certificates.',
    ctaLabel: 'Inspect open ledger',
    ctaHref: '/accounts',
    fallbackStillUrl: '/assets/images/activity-temple.svg',
    fallbackStillAlt:
      'Illustration representing Eedhal Trust transparent stewardship and double-entry accounting',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'noticeboard',
    order: 7,
    title: 'Noticeboard',
    sceneLabel: '07 / BECOME PART OF THE STORY',
    scrollWindowLabel: '78–90% scroll',
    headlineQuote: 'The next chapter needs you.',
    sceneTheme: 'french-green',
    locationLabel: 'Community Participation Board • Partners & Volunteers',
    activitySummary:
      'You are no longer just watching a story unfold — step inside through giving, hands-on Uzhavara Pani volunteering, or connecting with our team.',
    costContext:
      'Choose how you take part: contribute directly via 80G-eligible UPI/card, volunteer onsite, or connect for village shrine restoration.',
    body: 'Meaningful change is built together. Whether you sponsor a single day of Annadhanam meals, join a weekend shrine clearing drive, or share our mission with family, your hand completes the circle.',
    ctaLabel: 'Donate',
    ctaHref: '/give',
    fallbackStillUrl: '/assets/images/activity-annadhanam.svg',
    fallbackStillAlt:
      'Illustration representing Eedhal Trust donor and community participation invitations',
    videoClipUrl: null,
    videoDurationSeconds: null,
    participationPaths: [
      { label: 'Donate', href: '/give', emphasis: 'primary' },
      { label: 'Volunteer', href: '/contact?intent=volunteer', emphasis: 'secondary' },
      { label: 'Connect', href: '/contact', emphasis: 'secondary' },
    ],
    published: true,
  },
  {
    slug: 'the-front-desk',
    order: 8,
    title: 'The front desk',
    sceneLabel: '08 / CLOSING & FOOTER',
    scrollWindowLabel: '90–100% scroll',
    headlineQuote: 'Kindness continues with you.',
    sceneTheme: 'paper',
    locationLabel: 'Eedhal Arakkattalai Desk • Tamil Nadu, India',
    activitySummary:
      'Be a reason someone believes in kindness. Together, we can restore forgotten shrines and nourish a hundred lives tomorrow morning.',
    costContext:
      'Office hours: Mon – Sun, 7:00 AM – 8:00 PM IST • Dedicated coordinator response within 4 business hours.',
    body: 'Thank you for walking from The gate to The front desk. Donate directly today, reserve a memorial Annadhanam date, or reach our coordinator desk for documents and partnership details.',
    ctaLabel: 'Make a Difference · Donate Now',
    ctaHref: '/give',
    fallbackStillUrl: '/assets/images/hero-trust.svg',
    fallbackStillAlt:
      'Illustration of the Eedhal Arakkattalai front desk welcoming donors and volunteers',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
];

/**
 * Filters, sanitizes, sorts, and sequentially numbers published tour stops.
 * Drops unpublished or incomplete stops, enforces MAX_GATE_CLIP_SECONDS,
 * sorts by ascending `order` (tie-breaking on `slug`), and recomputes
 * contiguous `stopNumber`, `totalStops`, `prevStop`, and `nextStop` links.
 */
export function normalizePublishedTourStops(
  rawStops: readonly RawTourStop[],
): PublishedTourStop[] {
  const validStops = rawStops.filter(
    (stop) =>
      stop.published === true &&
      stop.fallbackStillUrl.trim() !== '' &&
      stop.slug.trim() !== '' &&
      stop.title.trim() !== '',
  );

  const sortedStops = [...validStops].sort((a, b) =>
    a.order !== b.order ? a.order - b.order : a.slug.localeCompare(b.slug),
  );

  const totalStops = sortedStops.length;

  return sortedStops.map((stop, index) => {
    const prev = index > 0 ? sortedStops[index - 1] : undefined;
    const next = index < totalStops - 1 ? sortedStops[index + 1] : undefined;

    const exceedsMaxClipDuration =
      stop.videoDurationSeconds != null &&
      stop.videoDurationSeconds > MAX_GATE_CLIP_SECONDS;

    const stopNumber = index + 1;
    const fallbackSceneLabel = `${String(stopNumber).padStart(2, '0')} / CHAPTER ${String(stopNumber).padStart(2, '0')}`;
    const fallbackTheme =
      DEFAULT_SCENE_THEMES[index % DEFAULT_SCENE_THEMES.length] ?? 'paper';

    return {
      ...stop,
      published: true,
      sceneLabel: stop.sceneLabel?.trim() || fallbackSceneLabel,
      scrollWindowLabel: stop.scrollWindowLabel?.trim() || `Stop ${stopNumber} of ${totalStops}`,
      headlineQuote: stop.headlineQuote?.trim() || stop.title,
      sceneTheme: stop.sceneTheme ?? fallbackTheme,
      videoClipUrl: exceedsMaxClipDuration ? null : stop.videoClipUrl,
      stopNumber,
      totalStops,
      prevStop: prev
        ? {
            slug: prev.slug,
            title: prev.title,
            stopNumber: index,
          }
        : null,
      nextStop: next
        ? {
            slug: next.slug,
            title: next.title,
            stopNumber: index + 2,
          }
        : null,
    };
  });
}

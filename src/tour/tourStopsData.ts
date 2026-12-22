import {
  MAX_GATE_CLIP_SECONDS,
  type PublishedTourStop,
  type RawTourStop,
} from './tourTypes';

/**
 * Default 8-stop Eedhal Trust campus walk in canonical SRS order.
 * Grounded in authentic Eedhal Trust domain details from legacy/data/store.json.
 */
export const DEFAULT_TOUR_STOPS: readonly RawTourStop[] = [
  {
    slug: 'the-gate',
    order: 1,
    title: 'The gate',
    locationLabel: 'Village Shrine Entrance • Tamil Nadu',
    activitySummary:
      'Restoring ancient dilapidated village temples (Sidhalamadaindha Kovilgal Meetka) & serving Daily Annadhanam to 100+ people.',
    costContext:
      '80G & 12A tax-exempt trust seva; open daily Mon–Sun, 7:00 AM – 8:00 PM IST.',
    body: 'Step through the outer gopuram threshold where Eedhal Trust begins its work: locating neglected rural shrines before weather and overgrowth claim their stone sanctums, and pairing every restoration with daily community meals.',
    ctaLabel: 'Support the mission',
    ctaHref: '/give',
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
    locationLabel: 'Temple Mandapam & Sanctum Perimeter • Rural Tamil Nadu',
    activitySummary:
      'Sidhalamadaindha Kovilgal Meetka — identifying dilapidated temples and restoring stone sanctums, gopurams, mandapams, and perimeter walls.',
    costContext:
      'Scoped per shrine phase from structural clearing and masonry repair to Kumbabhishekam readiness.',
    body: 'Inside the courtyard, stone pillars and weathered mandapams undergo careful structural stabilization. Each shrine is documented before work begins so villagers and patrons can follow its path back to active worship.',
    ctaLabel: 'Explore restoration work',
    ctaHref: '/work',
    fallbackStillUrl: '/assets/images/temple-restoration.jpg',
    fallbackStillAlt:
      'Ancient stone temple mandapam undergoing structural restoration',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'work-rooms',
    order: 3,
    title: 'The work rooms',
    locationLabel: 'Community Kitchen & Annadhanam Hall • Eedhal Trust Campus',
    activitySummary:
      'Daily Annadhanam — freshly cooked, nutritious traditional midday meals served with dignity to 100+ elders, devotees, and daily-wage workers.',
    costContext:
      '₹3,500 sponsors one full day of Daily Annadhanam for 100 people (3,000+ meals monthly).',
    body: 'Every morning before dawn, cooks and volunteers prepare rice, sambar, and seasonal accompaniments for more than a hundred guests. Memorial and anniversary sponsorships directly underwrite a day’s kitchen provisions.',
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
    locationLabel: 'Sanctum Caretakers, Elders & Volunteer Network',
    activitySummary:
      'Uzhavara Pani weekend cleaning drives, shrub clearance, festival Annadhanam, and Nithya Deepam sanctum lamp & caretaker support.',
    costContext:
      'Monthly caretaker stipends plus gingelly oil, wicks, and pooja essentials keep revived shrines lit daily.',
    body: 'Restoration holds only when people stay connected to the shrine. Village elders, temple caretakers, and weekend Uzhavara Pani volunteers tend the Nandavanam gardens and light the Nithya Deepam each evening.',
    ctaLabel: 'View seva gallery',
    ctaHref: '/gallery',
    fallbackStillUrl: '/assets/images/nithya-deepam.jpg',
    fallbackStillAlt:
      'Lit brass oil lamps for Nithya Deepam seva inside a restored village shrine',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'the-corridor',
    order: 5,
    title: 'The corridor',
    locationLabel: 'Village Learning Veranda & School Supply Desk',
    activitySummary:
      'Education support and local school supplies alongside rural temple revival and community care.',
    costContext:
      'Seasonal notebook, uniform, and study-kit distributions coordinated with local village families.',
    body: 'Along the outer corridor, community care extends to the children of temple artisans, farm labourers, and neighbouring hamlets through practical school kits and steady educational encouragement.',
    ctaLabel: 'See community programmes',
    ctaHref: '/work',
    fallbackStillUrl: '/assets/images/activity-education.jpg',
    fallbackStillAlt:
      'Rural students receiving notebooks and school supplies through Eedhal Trust education support',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'accounts-room',
    order: 6,
    title: 'Accounts room',
    locationLabel: 'Stewardship Ledger & 80G Compliance Desk',
    activitySummary:
      'Double-entry FIFO fund stewardship isolating cause-designated donations, audited disbursements, and 80G tax receipt issuance.',
    costContext:
      'Every rupee is tracked by cause bucket (Temple Restoration, Daily Annadhanam, Nithya Deepam, General Seva).',
    body: 'Transparency is built into the ledger itself. Incoming contributions are matched sequentially against verified field expenses under double-entry FIFO accounting so donors can inspect fund flows without guesswork.',
    ctaLabel: 'Inspect public accounts',
    ctaHref: '/accounts',
    fallbackStillUrl: '/assets/images/activity-temple.svg',
    fallbackStillAlt:
      'Illustration representing Eedhal Trust temple stewardship and transparent fund accounting',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'noticeboard',
    order: 7,
    title: 'Noticeboard',
    locationLabel: 'Trust Announcements, Milestones & Partner Board',
    activitySummary:
      'Verified temple restoration milestones, Amavasai and Pournami feeding notices, and institutional seva partners.',
    costContext:
      'Updated as field projects reach completion and partner commitments are verified.',
    body: 'The noticeboard posts Kumbabhishekam schedules, completed shrine handovers, festival Annadhanam calendars, and the community partners who stand behind each rural restoration.',
    ctaLabel: 'Meet trust partners',
    ctaHref: '/partners',
    fallbackStillUrl: '/assets/images/activity-annadhanam.svg',
    fallbackStillAlt:
      'Illustration representing Eedhal Trust community announcements and partner milestones',
    videoClipUrl: null,
    videoDurationSeconds: null,
    published: true,
  },
  {
    slug: 'the-front-desk',
    order: 8,
    title: 'The front desk',
    locationLabel: 'Eedhal Trust Office • Tamil Nadu, India',
    activitySummary:
      'Donor care, 80G receipt support, Annadhanam date reservations, and Uzhavara Pani volunteer coordination.',
    costContext:
      'Office hours: Mon – Sun, 7:00 AM – 8:00 PM IST; coordinator callbacks within 4 business hours for restoration & 80G enquiries.',
    body: 'Reach the Trust desk directly to reserve a memorial Annadhanam date, request 80G tax-exemption documentation, report a dilapidated village temple in need of assessment, or join the next volunteer seva drive.',
    ctaLabel: 'Contact the trust desk',
    ctaHref: '/contact',
    fallbackStillUrl: '/assets/images/hero-trust.svg',
    fallbackStillAlt:
      'Illustration of the Eedhal Trust welcome and enquiry desk in Tamil Nadu',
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

    return {
      ...stop,
      published: true,
      videoClipUrl: exceedsMaxClipDuration ? null : stop.videoClipUrl,
      stopNumber: index + 1,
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

import type { CanonicalStopSlug } from './tourTypes';

export interface SceneProductionRecord {
  sceneId: CanonicalStopSlug;
  sceneNumber: string;
  title: string;
  storyPurpose: string;
  backgroundAsset: string;
  foregroundElements: string;
  entryAnimation: string;
  scrollAnimation: string;
  exitAnimation: string;
  durationWindow: string;
  mobileTreatment: string;
  reducedMotionAlternative: string;
}

/**
 * Scene Production Specification registry matching Blueprint §11 so visual
 * choreography remains declarative, testable, and decoupled from CMS content.
 */
export const SCENE_PRODUCTION_RECORDS: Record<
  CanonicalStopSlug,
  SceneProductionRecord
> = {
  'the-gate': {
    sceneId: 'the-gate',
    sceneNumber: '01 / THE BEGINNING',
    title: 'The first impression',
    storyPurpose:
      'Open with humanity, calm atmosphere, and anticipation before trust details appear.',
    backgroundAsset: '/assets/images/hero-temple.jpg',
    foregroundElements:
      'EA brand mark, EEDHAL ARAKKATTALAI overline, headline, supporting line, scroll indicator',
    entryAnimation:
      'Timeline sequence at 0s (backdrop), 0.5s (logo), 1.0s (headline), 1.8s (subtitle), 2.2s (scroll hint)',
    scrollAnimation:
      'Background camera push-in 1.0 -> 1.12 driven by --scene-p; headline lifts and softens',
    exitAnimation: 'Smooth vertical image wipe into Scene 02',
    durationWindow: '0–10% scroll',
    mobileTreatment: 'Full-bleed 78svh frame with static poster + instant legible headline',
    reducedMotionAlternative: 'Immediate static opacity: 1 and scale(1) without delay',
  },
  courtyard: {
    sceneId: 'courtyard',
    sceneNumber: '02 / THE REALITY',
    title: 'The human story',
    storyPurpose:
      'Show dignified rural shrine realities and community stories without manipulative sorrow.',
    backgroundAsset: '/assets/images/temple-restoration.jpg',
    foregroundElements:
      'Circular clip-path portrait, secondary right inset, connecting SVG hairline, "Every life has a story."',
    entryAnimation: 'Soft circular mask expansion and staggered editorial headline',
    scrollAnimation:
      'Connector SVG path strokes across viewport while secondary still enters from right',
    exitAnimation: 'Gradual opacity cross-dissolve into Scene 03',
    durationWindow: '10–20% scroll',
    mobileTreatment: 'Single stacked portrait frame omitting floating right inset',
    reducedMotionAlternative: 'Full circle mask opened immediately and static connector stroke',
  },
  'work-rooms': {
    sceneId: 'work-rooms',
    sceneNumber: '03 / THE RESPONSE',
    title: 'The meaning of kindness',
    storyPurpose:
      'Move from empathy to concrete daily action: lighting the dawn kitchen for 100+ guests.',
    backgroundAsset: '/assets/images/daily-annadhanam.jpg',
    foregroundElements:
      'Pinned warm-light kitchen still, 3-layer foreground text with highlighted "kindness"',
    entryAnimation: 'Three-layer upward typography settle',
    scrollAnimation:
      'Pinned backdrop + horizontal pan drift while highlighted "kindness" word gains focus',
    exitAnimation: 'Vertical curtain transition into French green Scene 04',
    durationWindow: '20–35% scroll',
    mobileTreatment: 'Compact pinned stage with horizontal pan disabled for battery efficiency',
    reducedMotionAlternative: 'Static highlighted keyword badge on warm-lit photograph',
  },
  'the-people': {
    sceneId: 'the-people',
    sceneNumber: '04 / OUR IDENTITY',
    title: 'The identity reveal',
    storyPurpose:
      'Reveal Eedhal Arakkattalai, its people, caretakers, and commitment to public service.',
    backgroundAsset: '/assets/images/nithya-deepam.jpg',
    foregroundElements:
      'French green ground, scaling EA monogram (85% -> 100%), "This is Eedhal Arakkattalai."',
    entryAnimation: 'French green surface wash and monogram scale reveal',
    scrollAnimation:
      'Monogram scales 0.85 -> 1.00 and photographic panel expands cleanly into cream cadence',
    exitAnimation: 'Tonal dissolve from French green into warm Paper cream',
    durationWindow: '35–50% scroll',
    mobileTreatment: 'Monogram at 100% centered above sanctum photograph',
    reducedMotionAlternative: 'Static French green section with crisp white ink and 100% logo',
  },
  'the-corridor': {
    sceneId: 'the-corridor',
    sceneNumber: '05 / OUR ACTIONS',
    title: 'The work',
    storyPurpose:
      'Present a multi-chapter sequence of real trust initiatives with locations and progress index.',
    backgroundAsset: '/assets/images/activity-education.jpg',
    foregroundElements:
      '"Our actions speak.", 4-card horizontal activity montage with dates, locations & Read-more links',
    entryAnimation: 'Mask reveal of featured activity cards',
    scrollAnimation:
      'Controlled horizontal displacement parallax across active activity tiles + step counter',
    exitAnimation: 'Crossfade into dark editorial impact scene',
    durationWindow: '50–68% scroll',
    mobileTreatment: 'Responsive single/two-column swipeable card stack',
    reducedMotionAlternative: 'Zero horizontal displacement; static activity cards visible immediately',
  },
  'accounts-room': {
    sceneId: 'accounts-room',
    sceneNumber: '06 / OUR IMPACT',
    title: 'Our impact',
    storyPurpose:
      'Surface verified trust output metrics backed by double-entry ledger accountability.',
    backgroundAsset: '/assets/images/activity-temple.svg',
    foregroundElements:
      '"Together, we make a difference.", viewport-triggered verified counter tiles',
    entryAnimation: 'Single-run viewport count-up when entering fold',
    scrollAnimation: 'Subtle parallax depth on editorial audit summary',
    exitAnimation: 'Warm cream lift into Scene 07 invitation',
    durationWindow: '68–78% scroll',
    mobileTreatment: '2x2 tabular-nums metric tiles',
    reducedMotionAlternative: 'Static verified target figures rendered immediately with tabular-nums',
  },
  noticeboard: {
    sceneId: 'noticeboard',
    sceneNumber: '07 / BECOME PART OF THE STORY',
    title: 'Become part of the story',
    storyPurpose:
      'Invite visitors from observer to participant with Donate prominent beside Volunteer & Connect.',
    backgroundAsset: '/assets/images/activity-annadhanam.svg',
    foregroundElements:
      '"The next chapter needs you.", primary Donate Split-Arrow CTA, Volunteer, and Connect actions',
    entryAnimation: 'Warm invitation fade and French-green tint transition',
    scrollAnimation: 'Gentle elevation settle on participation paths',
    exitAnimation: 'Seamless bridge into Scene 08 closing frame',
    durationWindow: '78–90% scroll',
    mobileTreatment: 'Stacked 44px+ full-width invitation buttons',
    reducedMotionAlternative: 'Static visible participation CTAs',
  },
  'the-front-desk': {
    sceneId: 'the-front-desk',
    sceneNumber: '08 / CLOSING & FOOTER',
    title: 'Closing and footer',
    storyPurpose:
      'Conclude with Eedhal Arakkattalai identity, Donate invitation, Visit Map, and trust footer.',
    backgroundAsset: '/assets/images/hero-trust.svg',
    foregroundElements:
      '"Kindness continues with you.", Make a Difference CTA, practical links & Visit Map',
    entryAnimation: 'Calm closing settle leading into footer landmarks',
    scrollAnimation: 'Scroll indicator reaches 100% and settles above practical navigation band',
    exitAnimation: 'Connects cleanly to Visit Map & global footer',
    durationWindow: '90–100% scroll',
    mobileTreatment: 'Full-width CTA flowing directly into practical links and footer',
    reducedMotionAlternative: 'Immediate static closing scene and accessible navigation links',
  },
};

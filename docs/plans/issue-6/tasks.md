# Tasks — Issue #6: 8-Stop Guided Tour Homepage, Visit Map, and `/visit/{stop}` Pages

## Plan Summary
- **Issue:** `#6` — Implement 8-stop guided tour homepage, Visit Map, and `/visit/{stop}` pages
- **Branch:** `feature/6-8-stop-guided-tour`
- **Groups:** 4 groups (`6` tasks)

---

### Group 1: Static Assets, Tour Domain Model & Normalization (`parallel: true`)

**parallel: true**
**depends_on: none**

#### Task 1.1: Mirror image assets to `public/assets/images/` and create `src/tour/tourTypes.ts` & `src/tour/tourStopsData.ts`
- [x] Copy existing `assets/images/*` assets into `public/assets/images/` (leaving `assets/` intact)
- [x] Create `src/tour/tourTypes.ts` exporting `CANONICAL_STOP_SLUGS`, `MAX_GATE_CLIP_SECONDS = 8`, `RawTourStop`, `PublishedTourStop`, `TourStopNeighbor`
- [x] Create `src/tour/tourStopsData.ts` exporting `DEFAULT_TOUR_STOPS` (8 canonical stops seeded from Eedhal Trust data) and pure `normalizePublishedTourStops(rawStops)` (omits unpublished or media-less stops, renumbers `1..N`, resolves `prevStop` / `nextStop` with zero gaps)
- **Reference:** REQ-1, REQ-2, REQ-5, REQ-6
- **Files:** `public/assets/images/*`, `src/tour/tourTypes.ts`, `src/tour/tourStopsData.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 1.2: Create Payload `TourStops` collection (`src/collections/TourStops.ts`) & wire `payload.config.ts`
- [x] Create `src/collections/TourStops.ts` with `slug: 'tour-stops'`, Issue #4 RBAC (`tour_stops`), `published` visibility filtering, *Place before claim* fields, and `beforeValidate` hook rejecting `videoDurationSeconds > 8`
- [x] Register `TourStops` in `src/payload.config.ts` and update `src/payload-types.ts`
- **Reference:** REQ-2, REQ-5
- **Files:** `src/collections/TourStops.ts`, `src/payload.config.ts`, `src/payload-types.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

---

### Group 2: CMS Repository & Guided Tour UI Components

**parallel: false**
**depends_on: Group 1**

#### Task 2.1: Implement `src/tour/tourRepository.ts`
- [x] Create `src/tour/tourRepository.ts` exporting `getPublishedTourStops(options)` and `getPublishedTourStopBySlug(slug, options)` loading from Payload (`tour-stops`) when configured (with injectable `loadFromCms` and clean fallback to `DEFAULT_TOUR_STOPS` when DB is unset/empty)
- **Reference:** REQ-2, REQ-3, NFR-3
- **Files:** `src/tour/tourRepository.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 2.2: Implement `SiteHeader`, `VisitMapNav`, `GateClip`, and `TourStopSection` components (`src/components/tour/*`)
- [x] Create `src/components/tour/SiteHeader.tsx` with trust name, Visit Map anchor, `tel:` link, `Give` CTA (`/give`), and `/admin` / `/api/health` links
- [x] Create `src/components/tour/VisitMapNav.tsx` using accessible `<details>` + `<nav aria-label="Visit Map">` listing published stops `1..N` with `/#{slug}` and `/visit/{slug}` links
- [x] Create `src/components/tour/GateClip.tsx` (`'use client'`) rendering `muted`, `playsInline`, `<= 8s` video with `IntersectionObserver` off-screen pause, `prefers-reduced-motion` static fallback, and `<noscript>` `<img>`
- [x] Create `src/components/tour/TourStopSection.tsx` rendering complete no-JS-readable HTML sections (*Place before claim* + fallback still + stop navigation)
- [x] Create `src/components/tour/SiteFooter.tsx` shared footer
- **Reference:** REQ-1, REQ-3, REQ-4, REQ-5
- **Files:** `src/components/tour/SiteHeader.tsx`, `src/components/tour/VisitMapNav.tsx`, `src/components/tour/GateClip.tsx`, `src/components/tour/TourStopSection.tsx`, `src/components/tour/SiteFooter.tsx`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

---

### Group 3: App Router Pages & Reduced-Motion Styles

**parallel: false**
**depends_on: Group 2**

#### Task 3.1: Update `globals.css`, implement guided tour `/` (`page.tsx`), and implement `/visit/[stop]/page.tsx`
- [x] Update `src/app/(frontend)/globals.css` & `layout.tsx` using `emc-design-system` 3-layer CSS tokens (`Manrope` + `Geist Mono`, dot-grid hero, pill eyebrows, Split-Arrow CTAs), `>= 44x44px` touch targets, `<= 400ms` `opacity`/`transform` transitions, and `@media (prefers-reduced-motion: reduce)` disable rules
- [x] Update `src/app/(frontend)/page.tsx` (and `SiteHeader.tsx` / `TourStopSection.tsx`) to render all published tour stops (`The gate` .. `The front desk`), persistent `SiteHeader`, `VisitMapNav`, and `SiteFooter` completely in SSR HTML (plus updated `tests/routes.test.tsx` to `await HomePage()`)
- [x] Create `src/app/(frontend)/visit/[stop]/page.tsx` rendering standalone stop detail, Prev/Next stop navigation, Visit Map, `generateMetadata`, and HTTP `404` (`notFound()`) when unpublished or unknown
- **Reference:** REQ-1, REQ-2, REQ-3, REQ-4, REQ-5
- **Files:** `src/app/(frontend)/layout.tsx`, `src/app/(frontend)/globals.css`, `src/app/(frontend)/page.tsx`, `src/app/(frontend)/visit/[stop]/page.tsx`, `src/components/tour/SiteHeader.tsx`, `src/components/tour/TourStopSection.tsx`, `docs/plans/issue-6/design.md`, `tests/routes.test.tsx`
- **Verification:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` exit `0`
- **Status:** done

---

### Group 4: Tests & Full Verification

**parallel: false**
**depends_on: Group 3**

#### Task 4.1: Complete `tests/tour.test.ts`, finalize cinematic storyboard + EMC design system, and run full verification
- [x] Complete `tests/tour.test.ts` covering happy path (`1..8` stops, `01 / THE BEGINNING`..`08 / THE NEXT CHAPTER` storyboard, Visit Map, `/#accounts-room`, `/visit/courtyard`), edge case (SSR HTML readability without `<script>` tags / JS disabled + fallback stills, unpublishing a stop dynamically re-numbers Visit Map & prev/next links, reduced-motion & `<= 8s` Gate clip bounds, `emc-design-system` tokens), and error case (`/visit/unpublished-stop` invokes `notFound()`, rejecting `videoDurationSeconds > 8` in `TourStops`, `tour-stops` registered in `payload.config.ts`)
- [x] Upgrade homepage & CMS fields to sticky 8-scene motion-directed documentary (`SceneMotionController`, `CountUpStat`, `sceneMotionRegistry`, `TourStopSection` `storyboard`/`detail` modes, Scene 02 SVG connector & circular mask, Scene 04 French green identity reveal, Scene 05 activity montage, Scene 07 invitation paths) while keeping CMS separate from visual choreography
- [x] Update `tests/routes.test.tsx` to `await HomePage()` and lazy-load `@payload-config` in `src/auth/staffSessionAdapter.ts` to eliminate circular Payload config imports
- [x] Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `npm test`
- **Reference:** REQ-1..REQ-6
- **Files:** `tests/tour.test.ts`, `src/tour/*`, `src/collections/TourStops.ts`, `src/payload-types.ts`, `src/components/tour/*`, `src/app/(frontend)/*`, `src/auth/staffSessionAdapter.ts`, `docs/plans/issue-6/design.md`
- **Verification:** All 4 verification commands exit `0` with all unit/integration tests passing (`8` test files, `71/71` tests passed)
- **Status:** done

---

## Dependencies

```text
Group 1 (Assets + Tour Model + TourStops CMS, parallel: true)
         ↓
Group 2 (Tour Repository + UI Components, parallel: false)
         ↓
Group 3 (globals.css + / page + /visit/[stop] page, parallel: false)
         ↓
Group 4 (Tests & Full Verification, parallel: false)
```

## Definition of Done

- [x] All tasks marked `Status: done`
- [x] `npm run build` — zero errors
- [x] `npm run lint` — zero errors
- [x] `npm test` — all pass
- [x] All REQ-IDs (`REQ-1`..`REQ-6`) addressed

# Design — Issue #6: 8-Stop Guided Tour Homepage, Visit Map, and `/visit/{stop}` Pages

## 1. Architecture Overview

The guided tour & cinematic storyboard subsystem connects CMS editorial publishing with zero-JS resilient App Router rendering:

1. **Payload CMS Collection (`src/collections/TourStops.ts`)**:
   - Registers `'tour-stops'` in `src/payload.config.ts` and updates `src/payload-types.ts`.
   - Enforces `Content`/`Administrator` editing permissions (`tour_stops`) and `published = true` public read filtering.
   - Separates CMS content from choreography (`order`, `slug`, `sceneLabel`, `scrollWindowLabel`, `headlineQuote`, `sceneTheme`, *Place before claim* metadata, `fallbackStillUrl`, `videoDurationSeconds <= 8`) so administrators can update copy/media without touching code.
2. **Tour Domain & Normalization (`src/tour/tourTypes.ts`, `src/tour/tourStopsData.ts`, `src/tour/tourRepository.ts`)**:
   - Pure function `normalizePublishedTourStops(rawStops)` filters strictly (`published === true && fallbackStillUrl.trim().length > 0`), sorts ascending by `order`, applies defaults for storyboard themes (`film`, `dark`, `french-green`, `paper`), re-computes `stopNumber` (`1..N`) and `totalStops`, and attaches resolved `prevStop` / `nextStop` pointers with zero gaps.
   - Repository `getPublishedTourStops()` loads from Payload CMS when `DATABASE_URL` is configured, falling back cleanly to `DEFAULT_TOUR_STOPS` (8 scenes *01 / THE BEGINNING* .. *08 / THE NEXT CHAPTER* mapped 1:1 to `the-gate` .. `the-front-desk`).
3. **Resilient UI & Routes (`src/components/tour/*`, `src/app/(frontend)/page.tsx`, `src/app/(frontend)/visit/[stop]/page.tsx`)**:
   - `SiteHeader`: Minimal sticky translucent glass bar with Trust identity, Visit Map anchor, `tel:` trust number, `Give` Split-Arrow CTA (`/give`), and `/admin` / `/api/health` (scroll-driven transparent -> frosted state via `data-scrolled`).
   - `SceneMotionController`: Single passive scroll choreography driver updating progress indicator (`01 / 08`..`08 / 08`), header scroll state, and per-scene `--scene-p` (`0..1`) progress without firing fragmented listeners.
   - `CountUpStat`: Viewport-triggered tabular numerals counter (`100+` daily meals, `3,000+` monthly, `4` active pillars, `100%` ledger isolation) for Scene 06.
   - `sceneMotionRegistry.ts`: Declarative Scene Production Specification records (`SCENE_PRODUCTION_RECORDS`) for all 8 scenes decoupled from CMS copy.
   - `VisitMapNav`: Semantic `<nav aria-label="Visit Map">` inside native `<details open>` disclosure (works cleanly with zero JS!) placed after the opening storyboard for direct jumping.
   - `GateClip`: Progressive-enhancement `'use client'` video island for *The gate* (`muted`, `loop`, `playsInline`, `IntersectionObserver` off-screen pause, `prefers-reduced-motion` bypass, and `<noscript>` + fallback `<img>` poster).
   - `TourStopSection`: Supports `storyboard` mode (full-bleed sticky documentary scenes on `/`, including French Green identity band & Scene 05 activity montage) and `detail` mode (`/visit/{stop}` standalone view with Previous/Next links).
   - `/visit/[stop]` (`src/app/(frontend)/visit/[stop]/page.tsx`): Standalone dynamic route calling `notFound()` (HTTP `404`) when unpublished or unknown.

---

## 2. EMC Design System, CSS Transitions & Reduced Motion (`src/app/(frontend)/globals.css`, `layout.tsx`)

- **Design System (`emc-design-system`):** 3-layer CSS token architecture (`Primitive -> Semantic -> Component`) with Deep Teal (`#022d2c`), Electric Mint (`#00fa91` with `#022d2c` ink for high contrast), Mist canvas (`#f7f9fc`), `Manrope` + `Geist Mono` (`tabular-nums`), sticky translucent glass header, `22px × 22px` dot-matrix hero surface (`.emc-dot-grid`), pill eyebrows (`.emc-eyebrow`), skewed highlighter markers (`.emc-mark`), Bento cards, and Split-Arrow CTA buttons (`.btn-split`).
- Interactive transitions on `.btn`, `.btn-arrow-chip`, `.tour-nav-link`, and `.tour-stop-section` use strictly `opacity` and `transform` with `--emc-ease: cubic-bezier(0.22, 1, 0.36, 1)` (`<= 260ms`, within the `400ms` cap).
- `@media (prefers-reduced-motion: reduce)` sets `scroll-behavior: auto` and disables transitions/transforms cleanly.
- All navigation buttons/links enforce `min-height: 44px; min-width: 44px;` for 360px+ mobile touch ergonomics.

---

## 3. Module Layout

| File | Purpose |
|---|---|
| `public/assets/images/*` | Static public copy of `assets/images/*` served by Next.js App Router |
| `src/tour/tourTypes.ts` | Canonical `RawTourStop`, `PublishedTourStop`, `TourStopNeighbor` types & `MAX_GATE_CLIP_SECONDS = 8` |
| `src/tour/tourStopsData.ts` | Seeded 8 canonical stops + `normalizePublishedTourStops` pure renumbering/prev-next filter |
| `src/tour/tourRepository.ts` | Payload CMS loader + fallback `getPublishedTourStops` & `getPublishedTourStopBySlug` |
| `src/collections/TourStops.ts` | Payload CMS collection (`tour-stops`) with RBAC and duration `<= 8s` hook |
| `src/payload.config.ts`, `src/payload-types.ts` | Register `TourStops` collection & types |
| `src/components/tour/SiteHeader.tsx` | Persistent Trust header (name, Visit Map link, phone, Give CTA) |
| `src/components/tour/VisitMapNav.tsx` | No-JS `<details>` + `<nav>` Visit Map with deep links & `/visit/{stop}` links |
| `src/components/tour/GateClip.tsx` | Muted `<= 8s` off-screen-pausing, reduced-motion-safe media player |
| `src/components/tour/TourStopSection.tsx` | Complete HTML stop section (*Place before claim* + fallback still + nav) |
| `src/app/(frontend)/globals.css` | Guided tour styling, 44px tap targets, `<= 400ms` opacity/transform & reduced motion |
| `src/app/(frontend)/page.tsx` | 8-stop guided tour homepage (`/`) |
| `src/app/(frontend)/visit/[stop]/page.tsx` | Standalone stop route (`/visit/{stop}`) + HTTP 404 via `notFound()` |
| `tests/tour.test.ts`, `tests/routes.test.tsx` | Comprehensive unit/rendering tests & updated async HomePage SSR check |

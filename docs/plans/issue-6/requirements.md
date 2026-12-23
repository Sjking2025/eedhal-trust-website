# Requirements — Issue #6: 8-Stop Guided Tour Homepage, Visit Map, and `/visit/{stop}` Pages

## Context & Scope

Implement the server-rendered 8-stop guided storytelling homepage (`/`), deep-linkable stop sections (`/#accounts-room`), standalone stop pages (`/visit/{stop}`), persistent site header, Visit Map navigation, progressive-enhancement Gate media clip, and Payload CMS `TourStops` collection with live published visibility filtering.

This specification translates GitHub Issue `#6` (`v0.2 — Guided Tour, Media Galleries & Public Pages`) and SRS §2.3 & FR-1 into verifiable requirements.

---

## Functional Requirements

### REQ-1: Canonical 8-Stop Guided Tour Structure (`AC-1`, SRS FR-1)
- **WHEN** all stops are published, **THE SYSTEM SHALL** render all 8 stops in exact sequence on `/`:
  1. *The gate* (`the-gate`)
  2. *The courtyard* (`courtyard`)
  3. *The work rooms* (`work-rooms`)
  4. *The people* (`the-people`)
  5. *The corridor* (`the-corridor`)
  6. *Accounts room* (`accounts-room`)
  7. *Noticeboard* (`noticeboard`)
  8. *The front desk* (`the-front-desk`)
- Every stop section **SHALL** open with *Place before claim* (location label, activity summary, and cost context before trust claims) and render complete semantic HTML (`<section id={slug}>`) with a local still image readable with JavaScript disabled.
- **Priority:** High

### REQ-2: Payload `TourStops` Collection & Dynamic Visibility Filtering (`AC-2`)
- **THE SYSTEM SHALL** define a Payload CMS `tour-stops` collection (`src/collections/TourStops.ts`) enforcing Issue #4 RBAC (`tour_stops` permissions for `Content`, `Administrator`, and read-only `Auditor`; public `read` restricted to `published = true`) and validating `videoDurationSeconds <= 8`.
- **WHEN** any stop has `published === false` OR lacks a valid `fallbackStillUrl` (*Real or absent*), **THE SYSTEM SHALL** exclude it from the rendered homepage sections, omit it from the Visit Map, re-number remaining published stops sequentially (`1..N`), and re-wire Previous/Next links on `/visit/{stop}` without gaps.
- **Priority:** High

### REQ-3: Standalone `/visit/{stop}` Pages & 404 Handling (`AC-2`)
- **WHEN** a user requests `/visit/{stop}` for a published stop, **THE SYSTEM SHALL** server-render the full stop page with Visit Map navigation, sequential Previous/Next stop links, and a deep link back to `/#{stop}`.
- **WHEN** a user requests `/visit/{stop}` for an unpublished or nonexistent slug, **THE SYSTEM SHALL** invoke Next.js `notFound()` returning HTTP `404` without crashing navigation.
- **Priority:** High

### REQ-4: Persistent Header & No-JS Visit Map (`AC-1`)
- **THE SYSTEM SHALL** render a persistent header (`SiteHeader`) across `/` and `/visit/{stop}` displaying the trust name (*Eedhal Trust*), clickable Visit Map disclosure/anchor, trust telephone link, and primary `Give` action (`/give`) with `>= 44x44px` tap targets.
- **THE SYSTEM SHALL** provide a keyboard- and no-JS-accessible Visit Map (`VisitMapNav`) linking both `/#{slug}` (deep link) and `/visit/{slug}` (standalone page) for every published stop.
- **Priority:** High

### REQ-5: Gate Clip Media & Motion Constraints (`AC-3`)
- **WHEN** rendering Stop 1 (*The gate*) with a published clip (`videoClipUrl`), the media player (`GateClip`) **SHALL** enforce `muted`, `playsInline`, `duration <= 8s` constraint/metadata, automatic `pause()` when scrolled off-screen via `IntersectionObserver`, and fallback still `<img>` rendering under `prefers-reduced-motion: reduce` or disabled JavaScript.
- CSS transitions on tour components **SHALL** be restricted to `opacity` and `transform` with duration `<= 400ms`, and disabled under `@media (prefers-reduced-motion: reduce)`.
- **Priority:** High

### REQ-6: Static Public Assets Mirroring (`public/assets/images/`)
- Existing trust still visuals (`hero-temple.jpg`, `temple-restoration.jpg`, `daily-annadhanam.jpg`, `nithya-deepam.jpg`, `activity-education.jpg`, and SVGs) **SHALL** be servable at `/assets/images/*` via `public/assets/images/` while preserving `assets/` intact.
- **Priority:** Medium

---

## Non-Functional Requirements

- **NFR-1 (No-JS Progressive Enhancement):** Full tour narrative, fallback stills, persistent header, Visit Map links, and standalone `/visit/{stop}` navigation remain completely usable with browser JavaScript disabled.
- **NFR-2 (Strict Accessibility):** Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`), skip link, clear focus indicators, `>= 44x44px` mobile/desktop touch targets, and valid heading hierarchy.
- **NFR-3 (Fallback Safety):** Unconfigured `DATABASE_URL` cleanly serves default 8 seeded Eedhal Trust stops without crashing `next build` or static rendering tests.

---

## Out of Scope

- Mobile bottom bar, "I am in a hurry" summary overlay, and 30-day resume state (`#7`).
- Consent-gated gallery pipeline (`/gallery`, `/videos` — `#8`), full `/work` / `/about` / `/documents` / `/policies/{name}` (`#9`), and Sponsor Marquee (`#10`).

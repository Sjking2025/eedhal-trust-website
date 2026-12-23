# Requirements — Issue #7: Mobile Bottom Bar, "I am in a hurry" Summary, and 30-Day Resume State

## Context & Scope

Add mobile-first guided tour navigation ergonomics, a one-screen `"I am in a hurry"` fast-track donor summary, and 30-day local-storage tour resume persistence across `/` and `/visit/{stop}` pages.

This specification translates GitHub Issue `#7` (`v0.2 — Guided Tour, Media Galleries & Public Pages`) and SRS FR-1 into verifiable requirements.

---

## Functional Requirements

### REQ-1: Mobile Bottom Navigation Bar (`AC-1`)
- **THE SYSTEM SHALL** render a persistent mobile bottom navigation bar (`MobileTourBottomBar`) showing **Previous**, current stop name (with `Stop X of Y` indicator), **Next**, and **Give** (`/give`).
- Every interactive control inside the mobile bottom bar **SHALL** enforce a minimum touch target of `44×44 px`.
- **WHEN** the active pathname starts with `/give` **OR** an on-screen text keyboard is open (`input` / `textarea` / `select` / `contentEditable` focus or `visualViewport.height < innerHeight * 0.75`), **THE SYSTEM SHALL** automatically hide the mobile bottom bar (`shouldHideMobileBar === true`).
- **Priority:** High

### REQ-2: One-Screen `"I am in a hurry"` Summary (`AC-2`)
- **THE SYSTEM SHALL** expose a clear `"I am in a hurry"` trigger in the header and opening hero linking/jumping to `#hurry-summary`.
- **THE SYSTEM SHALL** render `#hurry-summary` completely in SSR HTML (usable both with and without JavaScript) displaying:
  - Trust registration credentials (`12A` / `80G` status)
  - Latest verified ledger entry queried safely from `ledger.ledger_entries` (with clean unseeded fallback when `DATABASE_URL` is unset or no entries exist yet)
  - Concise summary of Eedhal Trust's mission and a prominent **Give** CTA (`/give`)
- **Priority:** High

### REQ-3: 30-Day Tour Progress Persistence & Non-Blocking Resume Banner (`AC-3`)
- **WHEN** a visitor advances across stops on `/` or opens `/visit/{stop}`, **THE SYSTEM SHALL** store `{ slug, title, stopNumber, savedAtMs }` in `localStorage` under `eedhal_tour_resume_v1`.
- **WHEN** a returning visitor loads the site within `30` days (`<= 30 * 24 * 60 * 60 * 1000` ms) and a matching published stop exists, **THE SYSTEM SHALL** display a non-blocking banner offering `"Continue from {stop}"` (`href="#{slug}"` and dismiss button clearing state).
- **WHEN** stored state is older than `30` days **OR** references an unpublished stop **OR** contains corrupted JSON / invalid fields, **THE SYSTEM SHALL** discard and clear the stale/corrupted entry gracefully without throwing runtime errors and omit the banner.
- **Priority:** High

---

## Non-Functional Requirements

- **NFR-1 (SSR & No-JS Integrity):** `#hurry-summary` and core navigation remain functional in static HTML without client `<script>` tags in `HomePage` SSR markup.
- **NFR-2 (EMC Design System & Motion Safety):** Adheres to `--emc-*` tokens, `tabular-nums`, `>= 44×44 px` touch targets, and `@media (prefers-reduced-motion: reduce)`.
- **NFR-3 (Strict Hydration Safety):** `MobileTourBottomBar` and `ResumeTourBanner` guard `window` / `localStorage` access strictly inside effects/client handlers so React hydration never mismatches SSR HTML.

---

## Out of Scope

- Consent-gated Photo/Video Media Galleries (`/gallery`, `/videos` — Issue `#8`).
- Full `/work`, `/about`, `/documents`, and `/policies/{name}` pages (Issue `#9`).
- Sponsor Marquee (`/partners` — Issue `#10`).

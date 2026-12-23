# Design — Issue #7: Mobile Bottom Bar, "I am in a hurry" Summary, and 30-Day Resume State

## 1. Architecture Overview

Three cohesive client/server modules extend the Issue `#6` guided tour architecture cleanly without bloating initial page JS or breaking SSR:

1. **30-Day Resume Persistence (`src/tour/tourResumeStorage.ts`)**:
   - Constants: `TOUR_RESUME_STORAGE_KEY = 'eedhal_tour_resume_v1'`, `TOUR_RESUME_TTL_DAYS = 30`, `TOUR_RESUME_TTL_MS = 2_592_000_000`.
   - `saveTourResumeState`, `readTourResumeState`, and `clearTourResumeState` handle `try/catch` storage exceptions, validate JSON schema (`slug`, `title`, `stopNumber`, `savedAtMs`), verify `nowMs - savedAtMs <= TOUR_RESUME_TTL_MS` and `nowMs >= savedAtMs`, confirm the saved `slug` is still published, and automatically delete stale or corrupt entries.
2. **Hurry Summary Data Service (`src/tour/hurrySummaryService.ts`)**:
   - Exports `HurrySummaryData` and `getHurrySummaryData({ loadLatestLedgerEntry })`.
   - Safely queries `ledger.ledger_entries` joined with `ledger.ledger_accounts` (`LIMIT 1 ORDER BY posted_at DESC`) when `DATABASE_URL` is configured, or falls back gracefully to a structured `"Awaiting first posted entry"` status during static/unconfigured environments without throwing.
3. **Tour Chrome UI Components (`src/components/tour/*`)**:
   - `MobileTourBottomBar`: Client component listening passively to active `[data-scene-stage]` intersections (`/`), keyboard focus (`focusin`/`focusout` on inputs/textareas/selects/contentEditable), `visualViewport` shrink detection, and `pathname` (`/give*` suppression). Persists stop progression via `saveTourResumeState`.
   - `ResumeTourBanner`: Client component hydrating `readTourResumeState(stops)` in `useEffect` (zero SSR hydration mismatch), rendering a compact non-blocking `"Continue from {stop.title.toLowerCase()}"` banner anchored above content (`role="region"`), with an accessible dismiss action.
   - `HurrySummarySection`: Server component rendering the single-screen `#hurry-summary` card displaying Trust registrations (`12A & 80G`), latest ledger entry, core seva snapshot, and prominent Split-Arrow `Give` CTA (`/give`).
   - Wired into `SiteHeader` (`"I am in a hurry"` quick jump `#hurry-summary` / `/#hurry-summary`), `HomePage` (`/`), and `VisitStopPage` (`/visit/[stop]`).

---

## 2. Module Layout

| File | Purpose |
|---|---|
| `src/tour/tourResumeStorage.ts` | 30-day TTL `localStorage` persistence, corruption recovery, and expiry purging |
| `src/tour/hurrySummaryService.ts` | Latest ledger entry + registration summary loader with unconfigured fallback |
| `src/tour/mobileBarState.ts` | Pure helper functions for hide/show (`/give`, keyboard) & neighbor resolution |
| `src/components/tour/MobileTourBottomBar.tsx` | Responsive mobile bottom bar (`Previous`, stop title, `Next`, `Give` `>= 44×44 px`) |
| `src/components/tour/ResumeTourBanner.tsx` | Non-blocking `"Continue from {stop}"` return-visit prompt |
| `src/components/tour/HurrySummarySection.tsx` | One-screen `"I am in a hurry"` summary (`#hurry-summary`) |
| `src/components/tour/SiteHeader.tsx` | Add `"I am in a hurry"` anchor link |
| `src/app/(frontend)/page.tsx`, `visit/[stop]/page.tsx`, `globals.css` | Render tour chrome & responsive mobile bar styles |
| `tests/hurryAndMobileNav.test.ts` | Unit, SSR, expiry, corruption recovery, and keyboard/route hide tests |

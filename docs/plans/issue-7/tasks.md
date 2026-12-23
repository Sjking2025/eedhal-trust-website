# Tasks — Issue #7: Mobile Bottom Bar, "I am in a hurry" Summary, and 30-Day Resume State

## Plan Summary
- **Issue:** `#7` — Build mobile bottom bar, "I am in a hurry" summary, and 30-day resume state
- **Branch:** `feature/7-mobile-bar-hurry-summary-resume`
- **Groups:** 4 groups (`6` tasks)

---

### Group 1: Pure Resume Persistence, Mobile Bar Logic & Hurry Summary Data (`parallel: true`)

**parallel: true**
**depends_on: none**

#### Task 1.1: Implement 30-day resume storage (`src/tour/tourResumeStorage.ts`) and mobile bar helpers (`src/tour/mobileBarState.ts`)
- [x] Create `src/tour/tourResumeStorage.ts` exporting `TOUR_RESUME_STORAGE_KEY`, `TOUR_RESUME_TTL_DAYS = 30`, `TOUR_RESUME_TTL_MS`, `TourResumeState`, `saveTourResumeState`, `readTourResumeState`, and `clearTourResumeState` (handling >30d expiry and corrupted JSON gracefully without runtime errors)
- [x] Create `src/tour/mobileBarState.ts` exporting `shouldHideMobileBar` (`/give` + keyboard open detection) and `resolveMobileBarStop`
- **Reference:** REQ-1, REQ-3
- **Files:** `src/tour/tourResumeStorage.ts`, `src/tour/mobileBarState.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 1.2: Implement `src/tour/hurrySummaryService.ts`
- [x] Create `src/tour/hurrySummaryService.ts` exporting `HurrySummaryData`, `LedgerEntrySummary`, and `getHurrySummaryData` querying latest posted entry from `ledger.ledger_entries` when DB is active with safe fallback when unconfigured/empty
- **Reference:** REQ-2
- **Files:** `src/tour/hurrySummaryService.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

---

### Group 2: Tour Chrome UI Components (`src/components/tour/*`)

**parallel: true**
**depends_on: Group 1**

#### Task 2.1: Create `MobileTourBottomBar` and `ResumeTourBanner`
- [x] Create `src/components/tour/MobileTourBottomBar.tsx` (`'use client'`) rendering Previous, current stop title, Next, and Give (`>= 44×44 px`), tracking active scroll stop on `/` via `IntersectionObserver`, saving 30-day state, and auto-hiding when `/give` or input keyboard is open
- [x] Create `src/components/tour/ResumeTourBanner.tsx` (`'use client'`) rendering non-blocking `"Continue from {stop}"` prompt when valid `< 30d` state exists and allowing dismiss (`useSyncExternalStore` SSR-safe)
- **Reference:** REQ-1, REQ-3
- **Files:** `src/components/tour/MobileTourBottomBar.tsx`, `src/components/tour/ResumeTourBanner.tsx`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 2.2: Create `HurrySummarySection` and update `SiteHeader`
- [x] Create `src/components/tour/HurrySummarySection.tsx` rendering one-screen `#hurry-summary` card with trust 12A/80G registration status, latest ledger entry, core mission facts, and prominent `Give` Split-Arrow CTA
- [x] Update `src/components/tour/SiteHeader.tsx` to include `"I am in a hurry"` quick jump link
- **Reference:** REQ-2
- **Files:** `src/components/tour/HurrySummarySection.tsx`, `src/components/tour/SiteHeader.tsx`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

---

### Group 3: Wire Tour Pages & Mobile Styles (`globals.css`, `page.tsx`, `visit/[stop]/page.tsx`)

**parallel: false**
**depends_on: Group 2**

#### Task 3.1: Integrate components into pages and add mobile bar / resume / hurry CSS
- [x] Update `src/app/(frontend)/globals.css` with `.mobile-tour-bar` (`display: none` desktop, sticky bottom on `<= 768px`, `>= 44×44 px` controls, mobile footer padding), `.resume-tour-banner`, and `.hurry-summary-card` using `--emc-*` tokens and reduced-motion safety
- [x] Update `src/app/(frontend)/page.tsx` and `src/app/(frontend)/visit/[stop]/page.tsx` to include `ResumeTourBanner`, `HurrySummarySection` (`#hurry-summary`), and `MobileTourBottomBar`
- **Reference:** REQ-1, REQ-2, REQ-3
- **Files:** `src/app/(frontend)/globals.css`, `src/app/(frontend)/page.tsx`, `src/app/(frontend)/visit/[stop]/page.tsx`
- **Verification:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` exit `0`
- **Status:** done

---

### Group 4: Comprehensive Tests & Full Verification

**parallel: false**
**depends_on: Group 3**

#### Task 4.1: Complete `tests/hurryAndMobileNav.test.ts` and run full verification
- [x] Create and implement `tests/hurryAndMobileNav.test.ts` covering happy path (`Save Stop 3` -> reload within 30d -> `"Continue from the work rooms"`, `I am in a hurry` registrations & latest ledger entry), edge cases (expired `> 30d` timestamp clears cleanly without showing banner, hiding mobile bar on `/give` & open input keyboard, dynamic stop resolution), and error case (corrupted JSON resets gracefully without throwing runtime errors)
- [x] Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `npm test`
- **Reference:** REQ-1, REQ-2, REQ-3
- **Files:** `tests/hurryAndMobileNav.test.ts`
- **Verification:** All 4 verification commands exit `0` with all unit/integration tests passing (`9` test files, `79/79` tests passed)
- **Status:** done

---

## Dependencies

```text
Group 1 (Resume Storage + Mobile Bar State + Hurry Summary Data, parallel: true)
         ↓
Group 2 (MobileTourBottomBar + ResumeTourBanner + HurrySummarySection, parallel: true)
         ↓
Group 3 (globals.css + / page + /visit/[stop] page wiring, parallel: false)
         ↓
Group 4 (Tests & Full Verification, parallel: false)
```

## Definition of Done

- [x] All tasks marked `Status: done`
- [x] `npm run build` — zero errors
- [x] `npm run lint` — zero errors
- [x] `npm test` — all pass
- [x] All REQ-IDs (`REQ-1`..`REQ-3`) addressed

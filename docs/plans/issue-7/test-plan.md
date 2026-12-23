# Test Plan — Issue #7: Mobile Bottom Bar, "I am in a hurry" Summary, and 30-Day Resume State

## Traceability Matrix

| Test ID | Category | Requirement / AC | Scenario & Expected Result |
|---|---|---|---|
| `HM-01` | Happy path | `REQ-3`, `AC-3` | Save Stop 3 (*The work rooms*) and read back within 30 days (`"Continue from the work rooms"`) pointing to `#work-rooms` / `/visit/work-rooms` |
| `HM-02` | Happy path | `REQ-2`, `AC-2` | `getHurrySummaryData` & `HurrySummarySection` render 12A/80G trust registrations, latest posted ledger entry (or fallback), and `Give` CTA (`/give`), while `HomePage` links `#hurry-summary` via `"I am in a hurry"` |
| `HM-03` | Happy path | `REQ-1`, `AC-1` | `MobileTourBottomBar` renders Previous, active stop title, Next, and Give with `>= 44×44 px` controls (`min-height: 44px; min-width: 44px` in CSS) |
| `HM-04` | Edge case | `REQ-3`, `AC-3` | Expired (`> 30` days = `> 30 * 86_400_000` ms) saved timestamp returns `null` and removes stale localStorage entry cleanly |
| `HM-05` | Edge case | `REQ-1`, `AC-1` | `shouldHideMobileBar` returns `true` on `/give` (and `/give/*`) and whenever input keyboard is open |
| `HM-06` | Edge case | `REQ-3` | Unpublished saved slug is discarded automatically when reading resume state against live published stops |
| `HM-07` | Error case | `REQ-3` | Corrupted JSON or invalid field shapes in localStorage reset gracefully without throwing runtime errors |
| `HM-08` | Error case | `REQ-2` | Failed ledger DB query inside `getHurrySummaryData` falls back cleanly without breaking homepage or stop SSR |

# Test Plan — Issue #6: 8-Stop Guided Tour Homepage, Visit Map, and `/visit/{stop}` Pages

## Traceability Matrix

| Test ID | Category | Requirement / AC | Scenario & Expected Result |
|---|---|---|---|
| `GT-01` | Happy path | `REQ-1`, `AC-1` | Default seeded tour exposes all 8 canonical stops (`the-gate` .. `the-front-desk`) in exact order with *Place before claim* fields |
| `GT-02` | Happy path | `REQ-1`, `REQ-4` | `/` (`HomePage`) server-renders all 8 stops (`#the-gate` .. `#accounts-room` .. `#the-front-desk`), persistent header (`Visit Map`, `tel:`, `Give`), and deep links |
| `GT-03` | Happy path | `REQ-3` | `/visit/courtyard` renders standalone stop detail, Visit Map links, Previous (`the-gate`) and Next (`work-rooms`) navigation |
| `GT-04` | Happy path | `REQ-6` | Every default stop `fallbackStillUrl` exists on disk under `public/assets/images/` |
| `GT-05` | Edge case | `REQ-2`, `AC-2` | Unpublishing stops or omitting `fallbackStillUrl` automatically omits them from Visit Map, renumbers published stops `1..N`, and re-wires prev/next links without gaps |
| `GT-06` | Edge case | `REQ-1`, `NFR-1` | Static HTML (`renderToStaticMarkup`) for `/` and `/visit/[stop]` contains full stop narrative, fallback `<img>` stills, and zero `<script>` tags in homepage markup |
| `GT-07` | Edge case | `REQ-5`, `AC-3` | `GateClip` renders `muted`, `playsInline`, `data-max-duration-seconds="8"`, `<noscript>` fallback `<img>`, and `globals.css` restricts transitions to `<= 400ms` (`opacity`/`transform`) with `@media (prefers-reduced-motion: reduce)` |
| `GT-08` | Error case | `REQ-3`, `AC-2` | Requesting `/visit/unpublished-stop` or an unpublished stop slug invokes Next.js `notFound()` (HTTP `404`) cleanly |
| `GT-09` | Error case | `REQ-2`, `REQ-5` | `TourStops` Payload collection enforces RBAC (`tour_stops`) and `beforeValidate` rejects `videoDurationSeconds > 8` |
| `GT-10` | Integration | `REQ-2` | `payload.config.ts` registers `tour-stops` alongside `users` |

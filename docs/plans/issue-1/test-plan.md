## Test Plan — Issue #1: Scaffold Next.js App Router, Payload CMS v3, and TypeScript workspace

### Test Framework: Vitest (`vitest@^4.1.12`)

### Trace Anchor
Each test cites the REQ-ID it verifies. REQ coverage:
- REQ-1: 1
- REQ-2: 1
- REQ-3: 1
- REQ-4: 2
- REQ-5: 5
- REQ-6: 1
- REQ-7: 1
- REQ-8: 1

### Test Cases

#### Happy Path
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 1 | REQ-1 | unit | `package.json` exposes `build`, `lint`, `test`, `typecheck` scripts and pinned Next.js/Payload versions | Read `package.json` | All required scripts exist and versions match `design.md` |
| 2 | REQ-2 | unit | `tsconfig.json` enforces strict TypeScript and path aliases | Read `tsconfig.json` | `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, `@/*` & `@payload-config` configured |
| 3 | REQ-3 | integration | Payload config and `(payload)` route handlers are wired natively | Import `payload.config` & `(payload)` route exports | `users` collection (`auth: true`) and `REST_GET`/`RootPage` exports are defined |
| 4 | REQ-4 | integration | `GET /api/health` returns HTTP 200 JSON | Invoke `GET()` from `src/app/api/health/route.ts` | Status `200`, `{ ok: true, service: 'eedhal-trust', timestamp }` |
| 5 | REQ-4 | unit | Public homepage `/` renders complete trust landing HTML server-side | Render `HomePage` via `react-dom/server` `renderToStaticMarkup` | Non-empty HTML with trust title and `/admin` + `/api/health` links |
| 6 | REQ-5 | unit | `validateServerEnv` returns typed config when all required variables are valid | `{ DATABASE_URL: 'postgresql://u:p@localhost:5432/db', PAYLOAD_SECRET: 'secret-123' }` | Returns normalized `ServerEnv` with defaults for `NEXT_PUBLIC_SITE_URL` & `NODE_ENV` |

#### Edge Cases
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 7 | REQ-5 | unit | `.env.example` documents all required environment variables without live secrets | Read `.env.example` | Contains `DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NODE_ENV` with placeholder values |
| 8 | REQ-6 | unit | Next/Payload config modules load during build when `DATABASE_URL` is unset | Unset `DATABASE_URL` and `PAYLOAD_SECRET`, import `src/payload.config.ts` | Module resolves without throwing at import time |
| 9 | REQ-7 | unit | Prototype assets remain at `assets/` and legacy prototype files live in `legacy/` | Check filesystem paths | `assets/images/hero-temple.jpg` and `legacy/server.js` exist |
| 10 | REQ-8 | unit | `.gitignore` excludes `.env`, `.env.*.local`, `.next/`, `node_modules/`, `coverage/` | Read `.gitignore` | All required ignore patterns are present |

#### Error / Failure Cases
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 11 | REQ-5 | unit | Missing `DATABASE_URL` throws `MissingEnvError` with clear diagnostic | `{ PAYLOAD_SECRET: 'abc' }` (`DATABASE_URL` omitted/empty) | Throws `MissingEnvError` with `missingKeys` containing `'DATABASE_URL'` |
| 12 | REQ-5 | unit | Missing `PAYLOAD_SECRET` error never leaks present `DATABASE_URL` credentials | `{ DATABASE_URL: 'postgresql://user:supersecret@db:5432/app' }` | Throws `MissingEnvError` naming `PAYLOAD_SECRET`; message does NOT contain `'supersecret'` |
| 13 | REQ-5 | unit | Non-PostgreSQL `DATABASE_URL` scheme fails validation clearly | `{ DATABASE_URL: 'mysql://localhost/db', PAYLOAD_SECRET: 'abc' }` | Throws diagnostic error indicating `postgres://` or `postgresql://` scheme required |

### Coverage Target
- New code: 80% line coverage
- Critical paths: 100% branch coverage
- All REQ-IDs from `requirements.md` addressed

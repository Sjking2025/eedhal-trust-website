---
issue: 1
title: Scaffold Next.js App Router, Payload CMS v3, and TypeScript workspace
total_groups: 6
---

# Tasks — Issue #1: Scaffold Next.js App Router, Payload CMS v3, and TypeScript workspace

> **Source artifact** for the Paadhai SDLC pipeline. Atomic, ordered tasks grouped for execution. Each group declares `parallel: true|false`. `dev-implement` reads this file and auto-routes parallel-flagged groups to `dev-parallel`.

## Overview

Scaffold the strict TypeScript Next.js 16.5 App Router + Payload CMS v3 (`3.97.0`) workspace in 6 dependency-ordered groups: archive the prototype to `legacy/`, install pinned dependencies & tooling configs, add runtime env validation & Payload config, create `(frontend)` + `/api/health` and `(payload)` routes in parallel, and verify full build/lint/test/startup checks.

## Task Groups

### Group 1: Repository Hygiene & Prototype Archival

**parallel: false**
**depends_on: none**

#### Task 1.1: Archive static prototype files to `legacy/` and update `.gitignore`
- [x] Move prototype files (`index.html`, `admin.html`, `proposal.html`, `app.js`, `admin.js`, `server.js`, `styles.css`, `data/store.json`) into `legacy/` using `git mv`, keeping `assets/` untouched at root
- [x] Update `.gitignore` to exclude `node_modules/`, `.next/`, `out/`, `coverage/`, `.env`, `.env.*.local`, `*.log`, `.DS_Store`, `Thumbs.db`
- **Reference:** REQ-7, REQ-8, Design Decision 3
- **Files:** `.gitignore`, `legacy/*`
- **Verification:** `node -e "const fs=require('fs'); if(!fs.existsSync('assets/images/hero-temple.jpg')||!fs.existsSync('legacy/server.js')) process.exit(1)"` exits `0`; `git check-ignore .env .next/ node_modules/ coverage/` lists all four paths
- **Status:** done

#### Task 1.2: Document environment contract in `.env.example`
- [x] Create `.env.example` documenting `DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SITE_URL`, and `NODE_ENV` with placeholder examples and zero real credentials
- **Reference:** REQ-5, REQ-8
- **Files:** `.env.example`
- **Verification:** `node -e "const fs=require('fs'); const s=fs.readFileSync('.env.example','utf8'); ['DATABASE_URL','PAYLOAD_SECRET','NEXT_PUBLIC_SITE_URL','NODE_ENV'].forEach(k=>{if(!s.includes(k)) process.exit(1)})"` exits `0`
- **Status:** done

---

### Group 2: Dependencies, TypeScript, Next.js, ESLint & Vitest Config

**parallel: false**
**depends_on: Group 1**

#### Task 2.1: Initialize `package.json` with pinned compatible versions and install dependencies
- [x] Write `package.json` with `"type": "module"`, scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`, `payload`), `"engines": { "node": ">=22.0.0" }`, and pinned dependencies: `next@16.5.3`, `react@19.3.1`, `react-dom@19.3.1`, `payload@3.97.0`, `@payloadcms/next@3.97.0`, `@payloadcms/db-postgres@3.97.0`, `@payloadcms/richtext-lexical@3.97.0`, `graphql@^16.15.0`, `sharp@^0.35.6`; and devDependencies: `typescript@^5.9.3`, `@types/node@^22.15.0`, `@types/react@^19.1.0`, `@types/react-dom@^19.1.0`, `eslint@^9.39.5`, `eslint-config-next@16.5.3`, `vitest@^4.1.12`
- [x] Run `npm install` and verify `package-lock.json` is generated cleanly with zero peer dependency errors
- **Reference:** REQ-1, Design Decision 1, Design Decision 4
- **Files:** `package.json`, `package-lock.json`
- **Verification:** `npm install` exits with code `0` and `node -e "import('./package.json',{with:{type:'json'}}).then(()=>process.exit(0))"` exits `0`
- **Status:** done

#### Task 2.2: Configure strict `tsconfig.json` and `next.config.ts`
- [x] Write `tsconfig.json` with `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`, `"noEmit": true`, `"paths": { "@/*": ["./src/*"], "@payload-config": ["./src/payload.config.ts"] }`
- [x] Write `next.config.ts` wrapping `nextConfig` with `withPayload(nextConfig)` from `@payloadcms/next/withPayload`
- **Reference:** REQ-2, REQ-3, Design Decision 1
- **Files:** `tsconfig.json`, `next.config.ts`
- **Verification:** `npx tsc --noEmit` runs without config errors (once `src/` files exist)
- **Status:** done

#### Task 2.3: Configure `eslint.config.mjs` and `vitest.config.ts`
- [x] Write `eslint.config.mjs` using Next.js flat config (`eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`) ignoring `.next/**`, `legacy/**`, `node_modules/**`, `coverage/**`
- [x] Write `vitest.config.ts` with `resolve.alias` mapping `@` to `./src` and `@payload-config` to `./src/payload.config.ts`, excluding `.next/**` and `legacy/**`
- **Reference:** REQ-1, REQ-2, Design Decision 4
- **Files:** `eslint.config.mjs`, `vitest.config.ts`
- **Verification:** Both files parse with zero syntax errors under Node/TypeScript
- **Status:** done

---

### Group 3: Environment Guard & Payload Configuration

**parallel: false**
**depends_on: Group 2**

#### Task 3.1: Implement runtime environment validation in `src/lib/env.ts`
- [x] Create `src/lib/env.ts` exporting `ServerEnv`, `MissingEnvError`, `validateServerEnv(source?)`, and `assertDatabaseUrlConfigured()`
- [x] Ensure missing or empty `DATABASE_URL` or `PAYLOAD_SECRET` throws `MissingEnvError` listing the missing key name(s) without ever interpolating secret values
- [x] Ensure `validateServerEnv()` validates `DATABASE_URL` starts with `postgres://` or `postgresql://` when provided, and defaults `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000`) and `NODE_ENV` (`development`)
- **Reference:** REQ-5, REQ-6, Design Decision 2
- **Files:** `src/lib/env.ts`
- **Verification:** `npx tsc --noEmit` passes and unit tests in `dev-test`/`dev-implement` validate missing `DATABASE_URL` error formatting
- **Status:** done

#### Task 3.2: Create `src/collections/Users.ts`, `src/payload.config.ts`, and `src/payload-types.ts`
- [x] Create `src/collections/Users.ts` with `slug: 'users'`, `auth: true`, `admin: { useAsTitle: 'email' }`, and minimal `name` text field
- [x] Create `src/payload.config.ts` using `buildConfig`, `postgresAdapter` (reading `process.env.DATABASE_URL`), `lexicalEditor`, `sharp`, and `Users` collection, plus a runtime guard helper (`ensureRuntimeEnv`) invoked by Payload runtime hooks/endpoints so missing `DATABASE_URL` fails clearly at runtime while `next build` succeeds without a live DB
- [x] Generate or initialize `src/payload-types.ts` via `npx payload generate:types` (or typed stub matching `Config` until DB migration)
- **Reference:** REQ-2, REQ-3, REQ-5, REQ-6, Design Decision 2
- **Files:** `src/collections/Users.ts`, `src/payload.config.ts`, `src/payload-types.ts`
- **Verification:** `npx tsc --noEmit` passes with zero errors
- **Status:** done

---

### Group 4: Public App Router Frontend & Health Endpoint

**parallel: true**
**depends_on: Group 3**

#### Task 4.1: Create `(frontend)` root layout, stylesheet, and server-rendered homepage
- [x] Create `src/app/(frontend)/globals.css` with base typography and accessible Mild French Green theme custom properties
- [x] Create `src/app/(frontend)/layout.tsx` exporting `metadata` for Eethal Trust / Eedhal Trust and rendering `<html lang="en">`
- [x] Create `src/app/(frontend)/page.tsx` as a pure React Server Component rendering the initial accessible trust landing shell, links to `/admin` and `/api/health`, readable with JavaScript disabled
- **Reference:** REQ-2, REQ-4
- **Files:** `src/app/(frontend)/globals.css`, `src/app/(frontend)/layout.tsx`, `src/app/(frontend)/page.tsx`
- **Verification:** `npx tsc --noEmit` passes; page module exports default Server Component
- **Status:** done

#### Task 4.2: Create `/api/health` route handler
- [x] Create `src/app/api/health/route.ts` exporting `GET()` returning `NextResponse.json({ ok: true, service: 'eedhal-trust', timestamp: new Date().toISOString() }, { status: 200 })`
- **Reference:** REQ-4
- **Files:** `src/app/api/health/route.ts`
- **Verification:** `GET` handler returns HTTP `200` and `{ ok: true, service: 'eedhal-trust' }` in unit test
- **Status:** done

---

### Group 5: Payload CMS v3 App Router Mount

**parallel: true**
**depends_on: Group 3**

#### Task 5.1: Create `(payload)` layout, custom stylesheet, and admin catch-all routes
- [x] Create `src/app/(payload)/custom.scss`
- [x] Create `src/app/(payload)/admin/importMap.js` (initial/generated importMap)
- [x] Create `src/app/(payload)/layout.tsx` using `@payloadcms/next/layouts` (`RootLayout`, `handleServerFunctions`) wired to `@payload-config` and `importMap`
- [x] Create `src/app/(payload)/admin/[[...segments]]/page.tsx` and `not-found.tsx` using `@payloadcms/next/views` (`RootPage`, `NotFoundPage`, `generatePageMetadata`)
- **Reference:** REQ-3, Design Decision 1
- **Files:** `src/app/(payload)/custom.scss`, `src/app/(payload)/admin/importMap.js`, `src/app/(payload)/layout.tsx`, `src/app/(payload)/admin/[[...segments]]/page.tsx`, `src/app/(payload)/admin/[[...segments]]/not-found.tsx`
- **Verification:** `npx payload generate:importmap` and `npx tsc --noEmit` succeed cleanly
- **Status:** done

#### Task 5.2: Create `(payload)` API route handlers (`/api/[...slug]`, `/api/graphql`, `/api/graphql-playground`)
- [x] Create `src/app/(payload)/api/[...slug]/route.ts` exporting `REST_GET`, `REST_POST`, `REST_DELETE`, `REST_PATCH`, `REST_PUT`, `REST_OPTIONS` wrapped/bound to `@payload-config` and runtime env validation
- [x] Create `src/app/(payload)/api/graphql/route.ts` and `src/app/(payload)/api/graphql-playground/route.ts` exporting `GRAPHQL_POST`, `REST_OPTIONS`, and `GRAPHQL_PLAYGROUND_GET`
- **Reference:** REQ-3, REQ-5
- **Files:** `src/app/(payload)/api/[...slug]/route.ts`, `src/app/(payload)/api/graphql/route.ts`, `src/app/(payload)/api/graphql-playground/route.ts`
- **Verification:** `npx tsc --noEmit` passes with zero errors
- **Status:** done

---

### Group 6: Full Verification & Smoke Checks

**parallel: false**
**depends_on: Group 4, Group 5**

#### Task 6.1: Run full lint, typecheck, build, and unit tests
- [x] Run `npx tsc --noEmit`
- [x] Run `{config.stack.lint_cmd}`
- [x] Run `{config.stack.build_cmd}` without `DATABASE_URL` set (verifying REQ-6)
- [x] Run `{config.stack.test_cmd}` and verify all tests pass
- **Reference:** REQ-1, REQ-2, REQ-6
- **Files:** none (verification only)
- **Verification:** All four commands exit with code `0` and zero warnings/errors
- **Status:** done

#### Task 6.2: Verify runtime HTTP 200 and missing `DATABASE_URL` diagnostic behavior
- [x] Start built Next.js server (`npm run start`) with `DATABASE_URL` unset and verify `/api/health` returns `200`, `/` returns `200`, and `/admin` or Payload initialization throws/logs clear missing-`DATABASE_URL` diagnostic without leaking secrets
- [x] Verify if a local PostgreSQL instance is available, `/admin` responds HTTP `200`; otherwise document the runtime DB check result in verification notes
- **Reference:** REQ-3, REQ-4, REQ-5
- **Files:** none (verification only)
- **Verification:** Captured HTTP status codes and diagnostic error output from live server process
- **Status:** done

---

## Dependencies

```text
Group 1 (Hygiene & Prototype Archival, parallel: false)
   ↓
Group 2 (Dependencies & Tooling Configs, parallel: false)
   ↓
Group 3 (Env Guard & Payload Config, parallel: false)
   ├──→ Group 4 (Public Frontend & /api/health, parallel: true)
   └──→ Group 5 (Payload /admin & /api/* Mount, parallel: true)
           ↓
        Group 6 (Full Build, Lint, Test & Smoke Verification, parallel: false)
```

## Definition of Done

- [x] All tasks marked `Status: done`
- [x] `{config.stack.build_cmd}` — zero errors
- [x] `{config.stack.lint_cmd}` — zero errors
- [x] `{config.stack.test_cmd}` — all pass
- [x] All REQ-IDs (`REQ-1`..`REQ-8`) from `docs/plans/issue-1/requirements.md` addressed

## Deviations

- **Task 4.1 (`src/app/(frontend)/page.tsx`)**: Used `<Link href="/api/health" prefetch={false}>` instead of `<a href="/api/health">` to satisfy `@next/next/no-html-link-for-pages` in `eslint-config-next`.
- **Task 2.2 (`tsconfig.json`) & `.gitignore`**: `next build` added `.next/dev/types/**/*.ts` to `tsconfig.json` `include`, and `next-env.d.ts` + `*.tsbuildinfo` were added to `.gitignore` to keep generated Next/TS artifacts untracked.
- **Test verification (`tests/routes.test.tsx`)**: REQ-3 verifies Payload REST/GraphQL route exports and `payload.config` via dynamic import plus `admin/[[...segments]]/page.tsx` source checks to avoid Node Vitest importing `@payloadcms/ui`'s `.css` stylesheet files.
- **Task 6.2 (`/admin` live DB check)**: `next start` smoke check verified `/` (`200`), `/api/health` (`200`), and `/api/users` missing-`DATABASE_URL` diagnostic (`500` + `MissingEnvError`). Local PostgreSQL port `5432` is open, while `.env` credentials/database are not provisioned in Issue `#1` (configured in Issue `#2`).

# Design — Issue #1: Scaffold Next.js App Router, Payload CMS v3, and TypeScript workspace

> **Source artifact** for the Paadhai SDLC pipeline. Architecture, data structures, decisions. Each design choice references the REQ-IDs from `requirements.md` it satisfies.

## Overview

Replace the root-level Node HTTP prototype with a strict TypeScript Next.js 16.5 App Router + Payload CMS v3 (`3.97.0`) workspace under `src/`, archiving the prototype files into `legacy/`, preserving `assets/`, and enforcing fail-fast, secret-safe environment validation at runtime.

## Architecture

```text
d:\MVR_ET\
├── .env.example                 # Documented env contract (REQ-5)
├── .gitignore                   # Excludes .env*, .next/, node_modules/, coverage/ (REQ-8)
├── .paadhai.json                # Paadhai SDLC config
├── assets/                      # Preserved original prototype imagery (REQ-7)
├── legacy/                      # Archived prototype (index.html, server.js, data/store.json, ...) (REQ-7)
├── docs/                        # SRS and Paadhai spec artifacts
├── package.json                 # Pinned Next.js 16.5.3 + Payload 3.97.0 + Vitest scripts (REQ-1)
├── tsconfig.json                # Strict TypeScript + @/* and @payload-config aliases (REQ-2)
├── next.config.ts               # Wrapped with withPayload() (REQ-3)
├── eslint.config.mjs            # Next.js ESLint flat config (REQ-1)
├── vitest.config.ts             # Vitest runner config (REQ-1)
└── src/
    ├── payload.config.ts        # Payload v3 config (postgresAdapter, lexicalEditor, Users) (REQ-3, REQ-5)
    ├── payload-types.ts         # Generated Payload types placeholder/output (REQ-2)
    ├── collections/
    │   └── Users.ts             # Minimal auth-enabled Users collection for /admin boot (REQ-3)
    ├── lib/
    │   └── env.ts               # Runtime env validator (DATABASE_URL, PAYLOAD_SECRET) (REQ-5, REQ-6)
    └── app/
        ├── (frontend)/          # Public SSR route group (REQ-4)
        │   ├── globals.css
        │   ├── layout.tsx
        │   └── page.tsx
        ├── (payload)/           # Payload CMS route group (REQ-3)
        │   ├── custom.scss
        │   ├── layout.tsx
        │   ├── admin/
        │   │   ├── importMap.js
        │   │   └── [[...segments]]/
        │   │       ├── not-found.tsx
        │   │       └── page.tsx
        │   └── api/
        │       ├── [...slug]/route.ts
        │       ├── graphql/route.ts
        │       └── graphql-playground/route.ts
        └── api/
            └── health/
                └── route.ts     # GET /api/health -> 200 { ok: true } (REQ-4)
```

## Data Structures / API Contracts

```typescript
// src/lib/env.ts — supports REQ-5, REQ-6
export interface ServerEnv {
  DATABASE_URL: string;
  PAYLOAD_SECRET: string;
  NEXT_PUBLIC_SITE_URL: string;
  NODE_ENV: 'development' | 'test' | 'production';
}

export class MissingEnvError extends Error {
  public readonly missingKeys: readonly string[];
  constructor(missingKeys: readonly string[]);
}

export function validateServerEnv(
  source?: Record<string, string | undefined>
): ServerEnv;
```

```typescript
// GET /api/health response contract — supports REQ-4
export interface HealthResponse {
  ok: true;
  service: 'eedhal-trust';
  timestamp: string;
}
```

## Flow

1. **Build Time (`npm run build`)**: `next build` compiles `(frontend)`, `(payload)`, and `/api/health` using `withPayload(nextConfig)` without invoking `validateServerEnv` during static module load unless `PAYLOAD_REQUIRE_DB=true` or a live request executes — satisfies REQ-1, REQ-3, REQ-6.
2. **Runtime Startup / Request Handling**:
   - `GET /` renders the server-rendered Eedhal Trust landing scaffold HTML (zero client JS required) — satisfies REQ-4.
   - `GET /api/health` validates configuration readiness or returns `{ ok: true, service: 'eedhal-trust', timestamp }` (HTTP 200) — satisfies REQ-4.
   - `/admin` and `/api/[...slug]` invoke Payload's `RootPage` / `REST_GET` / `REST_POST` handlers backed by `src/payload.config.ts`; missing `DATABASE_URL` or `PAYLOAD_SECRET` throws `MissingEnvError` with a clear diagnostic naming the missing key(s) — satisfies REQ-3, REQ-5.

## Key Design Decisions

### Decision 1: Pin Next.js `16.5.3` + Payload `3.97.0` + `graphql@^16.15.0` + `typescript@^5.9.3`
**Chosen:** Pin verified compatible versions (`next@16.5.3`, `react@19.3.1`, `react-dom@19.3.1`, `payload@3.97.0`, `@payloadcms/next@3.97.0`, `@payloadcms/db-postgres@3.97.0`, `@payloadcms/richtext-lexical@3.97.0`, `graphql@^16.15.0`, `typescript@^5.9.3`, `eslint@^9.39.5`, `eslint-config-next@16.5.3`).
**Why:** Satisfies REQ-1, REQ-2, REQ-3 while avoiding npm peer-dependency conflicts (`@payloadcms/next@3.97.0` requires `next >=16.4.5 <17.0.0` and `graphql ^16.8.1`, while `graphql@latest` is `17.x`; `eslint-config-next@16.5.3` requires `typescript <6.1.0`, while `typescript@latest` is `7.x`).
**Alternatives rejected:** Unpinned `latest` tags (would pull `graphql@17` and `typescript@7`, breaking peer dependencies); Next.js 15.4.x (older branch when 16.5.3 is current and supported by Payload 3.97.0).

### Decision 2: Runtime-Only Fail-Fast Environment Guard (`src/lib/env.ts`)
**Chosen:** Validate `DATABASE_URL` and `PAYLOAD_SECRET` via `validateServerEnv()` when runtime/server boot executes, while letting `next.config.ts` / `payload.config.ts` support static `next build` when `DATABASE_URL` is absent.
**Why:** Satisfies both REQ-5 (clear diagnostic error on missing `DATABASE_URL` at startup) and REQ-6 (`npm run build` passes on a fresh checkout without a running Postgres server).
**Alternatives rejected:** Top-level unconditional `process.exit(1)` at module import time (would crash `next build` during Next.js route collection).

### Decision 3: Archive Prototype to `legacy/` and Preserve `assets/` at Root
**Chosen:** `git mv` the 8 prototype files (`index.html`, `admin.html`, `proposal.html`, `app.js`, `admin.js`, `server.js`, `styles.css`, `data/store.json`) into `legacy/`, keeping `assets/` untouched at root.
**Why:** Satisfies REQ-7 and avoids root filename ambiguity (`server.js`, `index.html`) while preserving git history and `assets/` for v0.2 issues.
**Alternatives rejected:** Deleting prototype files (loses immediate reference); leaving `server.js` and `index.html` at project root (confuses root entrypoints).

### Decision 4: Vitest for Unit/Integration Testing
**Chosen:** Use `vitest` (`^4.1.12`) with `tsconfigPaths` or explicit `@/` alias in `vitest.config.ts` for `npm test`.
**Why:** Satisfies REQ-1 with native TypeScript/ESM speed and clean Node 22/24 compatibility.
**Alternatives rejected:** Jest (heavier ESM/TS transform config with Next.js 16 + Payload v3).

**ADR Status:** ADR declined / deferred for Issue #1 (stack choices are already codified in `docs/srs.md` §4).

## Security Considerations

### Attack Surfaces
- **Environment & Secret Exposure**: Medium — accidental commit of `.env` or leaking `DATABASE_URL` credentials in startup error messages.
- **Unauthenticated Admin / API Access**: Medium — Payload `/admin` or `/api/users` exposed without auth boundaries.
- **Diagnostic Information Leakage**: Low — `/api/health` or error responses leaking environment variables or stack traces.

### Mitigations
- `.gitignore` explicitly ignores `.env`, `.env.*.local`, `.next/`, `node_modules/`, `coverage/` (REQ-8).
- `MissingEnvError` only lists missing variable names (e.g., `DATABASE_URL`, `PAYLOAD_SECRET`) and format hints without echoing values (REQ-5).
- `Users` collection enables `auth: true` so Payload enforces authentication on `/admin` and mutating `/api/users` endpoints by default (REQ-3).
- `/api/health` returns only `{ ok: true, service: 'eedhal-trust', timestamp }` with no environment or database details (REQ-4).

### Security Checklist
- [x] Input/env validated at runtime entrypoints (`src/lib/env.ts` — REQ-5)
- [x] No sensitive data in error messages or logs (REQ-5)
- [x] Authorization boundary active on `/admin` via Payload `Users` auth (REQ-3)
- [x] `.env*` excluded from git (REQ-8)

## Error Handling Strategy (optional)

- `validateServerEnv()` aggregates all missing/invalid required variables into a single `MissingEnvError` message (`Missing required server environment variable(s): DATABASE_URL, PAYLOAD_SECRET. Copy .env.example to .env and configure valid values.`), making startup misconfigurations immediately diagnosable.

## Testing Strategy Outline (optional)

- Vitest unit tests verify `validateServerEnv()` (valid config, missing `DATABASE_URL`, missing `PAYLOAD_SECRET`, secret-value redaction in error message), `GET /api/health` handler returning HTTP `200`, and `/` page component SSR rendering without client JS. Detailed test plan and stubs will be created in `/dev-test`.

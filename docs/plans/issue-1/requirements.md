# Requirements — Issue #1: Scaffold Next.js App Router, Payload CMS v3, and TypeScript workspace

> **Source artifact** for the Paadhai SDLC pipeline. EARS-format acceptance criteria with stable REQ-IDs that downstream skills (`dev-test`, `dev-implement`, `dev-audit`) reference directly.

## Overview

Initialize a strict TypeScript Next.js App Router + Payload CMS v3 full-stack application workspace pinned to Node 22+ LTS compatible package versions, with clean build/lint/test tooling and documented environment variables.

## Context

Per `docs/srs.md` (§2.1 and §4) and Milestone `v0.1 — Foundation, Database & Admin Core`, Eethal Trust (Eedhal Trust) is migrating from the static/JSON prototype (`server.js`, `data/store.json`, `index.html`, `admin.html`) to a unified TypeScript application built on Next.js App Router, Payload CMS v3, and PostgreSQL. Issue #1 establishes the foundational workspace so subsequent v0.1 issues (#2 Drizzle ledger isolation, #3 S3 storage, #4 MFA/RBAC/audit log, #5 PG worker) can build on a verified, type-safe base.

## Acceptance Criteria

### REQ-1: Clean Toolchain Execution
The system shall execute `{config.stack.build_cmd}`, `{config.stack.lint_cmd}`, and `{config.stack.test_cmd}` cleanly with exit code `0` and zero errors on a fresh checkout after dependency installation.

### REQ-2: Strict TypeScript Configuration
The system shall enforce strict TypeScript compilation (`"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`, `"noEmit": true`) across `src/` and configuration files.

### REQ-3: Native Payload CMS v3 Mount
The system shall mount Payload CMS v3 (`@payloadcms/next`, `@payloadcms/db-postgres`, `@payloadcms/richtext-lexical`) natively inside Next.js App Router, exposing `/admin` and `/api/*` route handlers alongside public `/` routes.

### REQ-4: Public Root and Health Endpoints
When an HTTP `GET` request is sent to `/` or `/api/health`, the system shall respond with HTTP `200` and render complete HTML on `/` without requiring client-side JavaScript.

### REQ-5: Environment Contract and Fail-Fast Startup
The system shall document all required environment variables (`DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NODE_ENV`) in `.env.example` without committing real secrets; when `DATABASE_URL` or `PAYLOAD_SECRET` is missing or empty at server/CMS runtime startup, the system shall throw a clear diagnostic error naming the missing variable(s) without exposing secret values.

### REQ-6: Build-Time Database Independence
When `{config.stack.build_cmd}` executes without a live PostgreSQL server (such as in CI or fresh-checkout builds), the Next.js production build shall complete without database connection errors while preserving runtime `DATABASE_URL` validation.

### REQ-7: Prototype and Asset Preservation
The system shall preserve `assets/` intact at the repository root and archive the original static prototype files (`index.html`, `admin.html`, `proposal.html`, `app.js`, `admin.js`, `server.js`, `styles.css`, `data/store.json`) under `legacy/` without deleting repository history.

### REQ-8: Secret and Build Artifact Hygiene
The system shall NOT track `.env`, `.env.*.local`, `.next/`, `node_modules/`, or `coverage/` in git.

## Definitions

- **Payload CMS v3**: Headless CMS embedded natively into Next.js App Router via `@payloadcms/next` and `withPayload`.
- **Runtime startup**: Execution paths that serve live requests or initialize Payload's database adapter outside static Next.js build-time module evaluation.
- **Prototype assets**: Existing visual files under `assets/images/` preserved for reference in downstream v0.2 media/tour issues.

## Assumptions

- Node.js 22 LTS or Node.js 24 LTS (compatible with `payload@3.97.0` and `next@16.5.3`) and `npm` are installed in local and CI environments.
- PostgreSQL schema isolation (`ledger` schema with `push: false`) is scoped to Issue #2; Issue #1 configures only the base `postgresAdapter` wiring and minimal `Users` auth collection needed to boot Payload `/admin`.
- India S3 storage (#3), MFA + 5-role RBAC + audit log (#4), and background job worker (#5) are out of scope for Issue #1.

## Non-Functional Requirements (optional)

- **Security**: Diagnostic error messages for missing environment variables must never include values of present secrets (`DATABASE_URL` credentials or `PAYLOAD_SECRET`).
- **Compatibility**: Must build and run tests cleanly on Windows and Linux without platform-specific shell assumptions in npm scripts.
- **Maintainability**: Path alias `@/*` resolves to `./src/*`, and `@payload-config` resolves to `./src/payload.config.ts`.

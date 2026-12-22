---
issue: 3
title: Implement India S3 storage buckets, EXIF stripping, and signed URL service
total_groups: 5
---

# Tasks — Issue #3: Implement India S3 storage buckets, EXIF stripping, and signed URL service

> **Source artifact** for the Paadhai SDLC pipeline. Atomic, ordered tasks grouped for execution. Each group declares `parallel: true|false`. `dev-implement` reads this file and auto-routes parallel-flagged groups to `dev-parallel`.

## Overview

Implement India-residency S3 storage (`ap-south-1`/`ap-south-2`), EXIF/GPS stripping with `sharp`, streaming multipart uploads (`@aws-sdk/lib-storage`), and 15-minute presigned URLs across 5 dependency-ordered groups (Groups 2 and 3 parallelized).

## Task Groups

### Group 1: Dependencies and Storage Environment Documentation

**parallel: false**
**depends_on: none**

#### Task 1.1: Install `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, and `@aws-sdk/lib-storage`
- [ ] Add `"@aws-sdk/client-s3": "^3.1195.0"`, `"@aws-sdk/lib-storage": "^3.1195.0"`, and `"@aws-sdk/s3-request-presigner": "^3.1195.0"` to `dependencies` in `package.json`
- [ ] Run `npm install` and verify `package-lock.json` resolves cleanly
- **Reference:** REQ-3, REQ-5, Design Decision 1
- **Files:** `package.json`, `package-lock.json`
- **Verification:** `npm install` exits `0` and `node -e "Promise.all([import('@aws-sdk/client-s3'),import('@aws-sdk/lib-storage'),import('@aws-sdk/s3-request-presigner')]).then(()=>console.log('aws_sdk_ok'))"` exits `0`
- **Status:** pending

#### Task 1.2: Document India S3 environment variables in `.env.example`
- [ ] Append `S3_REGION`, `S3_ENDPOINT`, `S3_PUBLIC_BUCKET`, `S3_PRIVATE_BUCKET`, `S3_PUBLIC_BASE_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and optional `TEST_S3_ENDPOINT` placeholders to `.env.example`
- **Reference:** REQ-1, REQ-7, REQ-8
- **Files:** `.env.example`
- **Verification:** `node -e "const fs=require('fs'); const s=fs.readFileSync('.env.example','utf8'); ['S3_REGION','S3_PUBLIC_BUCKET','S3_PRIVATE_BUCKET'].forEach(k=>{if(!s.includes(k)) process.exit(1)})"` exits `0`
- **Status:** pending

---

### Group 2: Storage Types & India-Region Configuration

**parallel: true**
**depends_on: Group 1**

#### Task 2.1: Define storage contracts and error classes in `src/storage/storageTypes.ts`
- [ ] Create `src/storage/storageTypes.ts` exporting `INDIA_S3_REGIONS`, `MAX_SIGNED_URL_TTL_SECONDS` (`900`), `DEFAULT_MULTIPART_PART_SIZE_BYTES` (`5 * 1024 * 1024`), `StorageConfigError`, `StorageSecurityError`, `StorageValidationError`, and request/result interfaces
- **Reference:** REQ-1, REQ-2, REQ-3, REQ-5, REQ-6
- **Files:** `src/storage/storageTypes.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** pending

#### Task 2.2: Implement India-region S3 config validator in `src/storage/s3Config.ts`
- [ ] Create `src/storage/s3Config.ts` exporting `validateIndiaS3Config(input)` and `loadIndiaS3ConfigFromEnv(source?)` enforcing `ap-south-1` / `ap-south-2`, distinct `publicBucket` vs `privateBucket`, and rejecting non-India regions or endpoints
- **Reference:** REQ-1, REQ-7
- **Files:** `src/storage/s3Config.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** pending

---

### Group 3: Object Key Sanitizer & EXIF/GPS Stripper

**parallel: true**
**depends_on: Group 1**

#### Task 3.1: Implement S3 object key sanitizer in `src/storage/keySanitizer.ts`
- [ ] Create `src/storage/keySanitizer.ts` exporting `sanitizeStorageKey(key)` rejecting empty strings, leading/trailing slashes, `..` traversal, backslashes, control chars, and null bytes
- **Reference:** REQ-6
- **Files:** `src/storage/keySanitizer.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** pending

#### Task 3.2: Implement `sharp` EXIF/GPS stripping pipeline in `src/storage/exifStripper.ts`
- [ ] Create `src/storage/exifStripper.ts` exporting `stripImageExif(buffer, options?)` (`.rotate()`, optional `maxWidthPx` resize without enlargement, output `webp`/`avif`/`jpeg` with zero `.withMetadata()`) and `inspectExifPresence(buffer)` using `sharp`
- **Reference:** REQ-4, Design Decision 2
- **Files:** `src/storage/exifStripper.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** pending

---

### Group 4: India S3 Storage Service & Barrel Exports

**parallel: false**
**depends_on: Group 2, Group 3**

#### Task 4.1: Implement `IndiaS3StorageService` in `src/storage/s3StorageService.ts`
- [ ] Create `src/storage/s3StorageService.ts` supporting streaming multipart `Upload` (`@aws-sdk/lib-storage`), `uploadPrivateObject()` (enforcing `ACL: 'private'` + `AES256`/`aws:kms` encryption and rejecting overrides), `uploadPublicDerivative()`, `uploadMediaWithOriginal()`, and `getPrivateSignedUrl()` (capped at `<= 900s` via `@aws-sdk/s3-request-presigner`)
- **Reference:** REQ-1, REQ-2, REQ-3, REQ-4, REQ-5, REQ-6
- **Files:** `src/storage/s3StorageService.ts`
- **Verification:** `npx tsc --noEmit` exits `0`
- **Status:** pending

#### Task 4.2: Export storage service and env factory in `src/storage/index.ts`
- [ ] Create `src/storage/index.ts` exporting `createIndiaS3StorageFromEnv` and all public storage types, errors, config, sanitizer, EXIF, and service APIs
- **Reference:** REQ-1, REQ-3, REQ-4
- **Files:** `src/storage/index.ts`
- **Verification:** `npx tsc --noEmit` and `{config.stack.build_cmd}` exit `0`
- **Status:** pending

---

### Group 5: Full Verification & Storage Integration Check

**parallel: false**
**depends_on: Group 4**

#### Task 5.1: Run full typecheck, lint, build, and test suite
- [ ] Run `npx tsc --noEmit`
- [ ] Run `{config.stack.lint_cmd}`
- [ ] Run `{config.stack.build_cmd}`
- [ ] Run `{config.stack.test_cmd}` and confirm all unit tests (including real JPEG EXIF/GPS stripping and 25 MB stream upload) pass
- **Reference:** REQ-4, REQ-5, REQ-8
- **Files:** none (verification only)
- **Verification:** All four commands exit `0` with zero errors
- **Status:** pending

#### Task 5.2: Run conditional live S3 HTTP 403 / presigned URL verification (when `TEST_S3_ENDPOINT` available)
- [ ] Execute live S3 integration check if `TEST_S3_ENDPOINT` is configured (or document gated skip when unset)
- **Reference:** REQ-2, REQ-3, REQ-8
- **Files:** none (verification only)
- **Verification:** Captured test runner output confirming live S3 check or clean `TEST_S3_ENDPOINT`-gated skip
- **Status:** pending

---

## Dependencies

```text
Group 1 (AWS SDK v3 & .env.example, parallel: false)
   ├──→ Group 2 (Storage Types & India S3 Config, parallel: true)
   └──→ Group 3 (Key Sanitizer & EXIF Stripper, parallel: true)
           ↓
        Group 4 (IndiaS3StorageService & Barrel Exports, parallel: false)
           ↓
        Group 5 (Full Verification & S3 Check, parallel: false)
```

## Definition of Done

- [ ] All tasks marked `Status: done`
- [ ] `{config.stack.build_cmd}` — zero errors
- [ ] `{config.stack.lint_cmd}` — zero errors
- [ ] `{config.stack.test_cmd}` — all pass
- [ ] All REQ-IDs (`REQ-1`..`REQ-8`) from `docs/plans/issue-3/requirements.md` addressed

## Deviations

*(Empty initially. `dev-implement` and `dev-parallel` append notes here when a step differs from plan.)*

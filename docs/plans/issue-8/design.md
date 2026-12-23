# Design — Issue #8: Consent-Gated Media Galleries, AVIF/WebP Pipeline & 1-Hour Purge

## 1. Architecture Overview

The media subsystem extends the existing India S3 + `sharp` EXIF stripper (`src/storage/`) and PostgreSQL background worker (`src/worker/`) into a complete consent-first publishing pipeline:

1. **Consent & Safeguarding Domain (`src/media/mediaTypes.ts`, `src/media/consentGuard.ts`)**:
   - Validates `altText` (`trim().length > 0`), `consentStatus === 'recorded'`, minor safeguarding (`minorDepicted => consentRef` present), YouTube `youtube-nocookie.com` normalization, and local clip cap `<= 3 MB`.
   - Throws `MediaValidationError` (HTTP `422`) when violated so both Payload Admin (`APIError` `422`) and `/api/media/*` enforce identical rules (`AC-1`).
2. **Focal-Point Image Pipeline (`src/media/imageTransformPipeline.ts`)**:
   - Generates `['avif', 'webp']` × `[400, 800, 1200, 2000]` px derivatives using `sharp`, stripping EXIF/GPS metadata and applying focal-point crop coordinates `{ x, y }` clamped `0..1`.
3. **Resumable 100-Photo Bulk Upload (`src/media/bulkUploadSession.ts`, `src/media/bulkUploadHandlers.ts`)**:
   - Tracks `init`, per-item `upload` (idempotent on `clientItemId`), and `status` inspection for up to `100` files (`<= 25 MB` each), enabling seamless continuation after network interruptions.
4. **1-Hour Consent Withdrawal Purge (`src/media/consentPurgeService.ts`)**:
   - Unpublishes item (`published = false`, `consentStatus = 'withdrawn'`), deletes public derivative S3 keys when S3 adapter is present, triggers `revalidatePath` on `/gallery`, `/gallery/{album}`, and `/videos`, enqueues `media_consent_purge` verification job in `ledger.background_jobs` (`<= 60m` SLA), and writes audit log entry.
5. **Payload CMS & Protected APIs (`src/collections/MediaAlbums.ts`, `src/collections/MediaItems.ts`, `src/app/api/media/*`)**:
   - Registered in `src/payload.config.ts` & `src/payload-types.ts`, using Issue #4 RBAC (`media`).
   - Protected routes: `GET`/`POST /api/media/items`, `PATCH /api/media/items` (consent withdrawal), and `POST`/`GET /api/media/bulk-upload`.
6. **Public Gallery UI & Routes (`src/media/galleryRepository.ts`, `src/components/gallery/*`, `/gallery`, `/gallery/[album]`, `/videos`)**:
   - Authentic seeded albums (`temple-restoration`, `daily-annadhanam`, `seva-community`) with full EXIF-free local stills from `/assets/images/`.
   - `AccessibleLightbox` (`ArrowLeft`/`ArrowRight`, `Escape`, touch swipe, shareable `?photo={id}`), `PrivacyVideoCard` (`youtube-nocookie.com` tap-to-load facade & captioned `<= 3 MB` clip viewer), styled with `emc-design-system`.

---

## 2. Module Layout

| File | Purpose |
|---|---|
| `src/media/mediaTypes.ts` | Media/Album/Video/Derivative/BulkUpload types & size/consent constants |
| `src/media/consentGuard.ts` | Consent + Alt-Text + Minor safeguarding + YouTube nocookie + `<= 3 MB` validation |
| `src/media/imageTransformPipeline.ts` | `sharp` focal-point `400/800/1200/2000` px `avif`/`webp` EXIF-free generator |
| `src/media/bulkUploadSession.ts` | Resumable `100`-photo batch session store with `clientItemId` deduplication |
| `src/media/consentPurgeService.ts` | Unpublish + S3 purge + Next.js cache revalidation + 1-hour worker job |
| `src/collections/MediaAlbums.ts`, `MediaItems.ts` | Payload collections with `media` RBAC, `beforeValidate` (`422`), `afterChange` purge hook |
| `src/payload.config.ts`, `src/payload-types.ts` | Register `MediaAlbums` & `MediaItems` |
| `src/media/mediaApiHandlers.ts`, `bulkUploadHandlers.ts` | Staff MFA + RBAC protected API handlers |
| `src/app/api/media/items/route.ts`, `bulk-upload/route.ts` | Next.js 16 App Router API endpoints |
| `src/media/galleryRepository.ts` | CMS + fallback seeded albums/items/videos filtered strictly by consent + published |
| `src/components/gallery/{AccessibleLightbox,PrivacyVideoCard,AlbumGalleryView}.tsx` | Keyboard/swipe lightbox + tap-to-load video player |
| `src/app/(frontend)/gallery/{page.tsx,[album]/page.tsx}`, `videos/page.tsx` | SSR public `/gallery`, `/gallery/{album}`, and `/videos` pages |
| `tests/mediaGallery.test.ts` | Complete verification suite covering `AC-1`..`AC-3` & Test Checklist |

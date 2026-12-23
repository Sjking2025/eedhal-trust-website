# Tasks — Issue #8: Consent-Gated Media Galleries, AVIF/WebP Pipeline & 1-Hour Purge

## Plan Summary
- **Issue:** `#8` — Implement consent-gated Media Galleries, AVIF/WebP pipeline, and 1-hour purge
- **Branch:** `feature/8-consent-media-galleries-pipeline`
- **Groups:** 5 groups (`9` tasks)

---

### Group 1: Media Types, Consent Guard & Multi-Size Image Pipeline (`parallel: true`)

**parallel: true**
**depends_on: none**

#### Task 1.1: Create `src/media/mediaTypes.ts` and `src/media/consentGuard.ts`
- [x] Create `src/media/mediaTypes.ts` defining `DERIVATIVE_WIDTHS = [400, 800, 1200, 2000]`, `DERIVATIVE_FORMATS = ['avif', 'webp']`, `MAX_BULK_PHOTOS = 100`, `MAX_PHOTO_SIZE_BYTES = 25 * 1024 * 1024`, `MAX_LOCAL_CLIP_BYTES = 3 * 1024 * 1024`, `CONSENT_PURGE_DEADLINE_MS = 3_600_000`, `MediaValidationError`, and domain interfaces
- [x] Create `src/media/consentGuard.ts` implementing `assertPublishableMedia` (blocking empty `altText`, `consentStatus !== 'recorded'`, minor safeguarding violation, invalid clip size, uncaptioned video), and `toPrivacyEnhancedYouTubeEmbedUrl` (`youtube-nocookie.com`)
- **Reference:** REQ-1, REQ-3
- **Files:** `src/media/mediaTypes.ts`, `src/media/consentGuard.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 1.2: Implement focal-point AVIF/WebP transform pipeline (`src/media/imageTransformPipeline.ts`)
- [x] Create `src/media/imageTransformPipeline.ts` generating `400`, `800`, `1200`, and `2000` px `avif` and `webp` derivatives via `sharp`, honoring normalized `{ x, y }` focal points and verifying EXIF/GPS tags are stripped
- **Reference:** REQ-2
- **Files:** `src/media/imageTransformPipeline.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

---

### Group 2: Resumable Bulk Upload & 1-Hour Consent Withdrawal Purge (`parallel: true`)

**parallel: true**
**depends_on: Group 1**

#### Task 2.1: Implement resumable 100-photo bulk upload manager (`src/media/bulkUploadSession.ts`)
- [x] Create `src/media/bulkUploadSession.ts` supporting up to `100` photos (`<= 25 MB` each), `clientItemId` idempotency, interruption resumption with zero lost/duplicated items, and session progress snapshots
- **Reference:** REQ-4
- **Files:** `src/media/bulkUploadSession.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 2.2: Implement 1-hour consent withdrawal purge (`src/media/consentPurgeService.ts`)
- [x] Create `src/media/consentPurgeService.ts` unpublishing withdrawn items, purging S3 keys, triggering Next.js `revalidatePath` on `/gallery`, `/gallery/{album}`, and `/videos`, and scheduling a `'media_consent_purge'` job in `ledger.background_jobs` within the `60`-minute SLA
- **Reference:** REQ-6
- **Files:** `src/media/consentPurgeService.ts`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

---

### Group 3: Payload Media Collections & Protected API Routes

**parallel: false**
**depends_on: Group 2**

#### Task 3.1: Create `MediaAlbums` & `MediaItems` Payload collections and register in `payload.config.ts`
- [x] Create `src/collections/MediaAlbums.ts` and `src/collections/MediaItems.ts` enforcing `media` RBAC, public `read` restricted to `published = true AND consentStatus = 'recorded'`, `beforeValidate` HTTP `422` `assertPublishableMedia`, and `afterChange` consent withdrawal purge hook
- [x] Register collections in `src/payload.config.ts` and `src/payload-types.ts`
- **Reference:** REQ-1, REQ-2, REQ-3, REQ-6
- **Files:** `src/collections/MediaAlbums.ts`, `src/collections/MediaItems.ts`, `src/payload.config.ts`, `src/payload-types.ts`
- **Verification:** `npx tsc --noEmit`, `npm run lint`, and `npm test` exit `0`
- **Status:** done

#### Task 3.2: Implement `/api/media/items` and `/api/media/bulk-upload` endpoints
- [x] Create `src/media/mediaApiHandlers.ts`, `src/media/bulkUploadHandlers.ts`, `src/app/api/media/items/route.ts`, and `src/app/api/media/bulk-upload/route.ts` enforcing MFA + `media` RBAC, HTTP `422` on consent/alt-text failure, consent withdrawal purge, and resumable bulk batches
- **Reference:** REQ-1, REQ-4, REQ-6
- **Files:** `src/media/mediaApiHandlers.ts`, `src/media/bulkUploadHandlers.ts`, `src/app/api/media/items/route.ts`, `src/app/api/media/bulk-upload/route.ts`
- **Verification:** `npx tsc --noEmit` and `npm run build` exit `0`
- **Status:** done

---

### Group 4: Public `/gallery`, `/gallery/[album]`, `/videos` & Accessible Lightbox

**parallel: false**
**depends_on: Group 3**

#### Task 4.1: Create gallery repository & UI components (`src/media/galleryRepository.ts`, `src/components/gallery/*`)
- [x] Create `src/media/galleryRepository.ts` with CMS + seeded authentic albums/photos/videos strictly filtered by `published === true && consentStatus === 'recorded' && altText.trim().length > 0`
- [x] Create `AccessibleLightbox.tsx` (keyboard Arrows, Escape, swipe gestures, shareable `?photo=` links), `PrivacyVideoCard.tsx` (tap-to-load `youtube-nocookie.com` & `<= 3 MB` captioned local clips), and `AlbumGalleryView.tsx`
- **Reference:** REQ-1, REQ-3, REQ-5
- **Files:** `src/media/galleryRepository.ts`, `src/components/gallery/AccessibleLightbox.tsx`, `src/components/gallery/PrivacyVideoCard.tsx`, `src/components/gallery/AlbumGalleryView.tsx`
- **Verification:** `npx tsc --noEmit` and `npm run lint` exit `0`
- **Status:** done

#### Task 4.2: Implement `/gallery`, `/gallery/[album]`, and `/videos` routes + gallery styles
- [x] Create `src/app/(frontend)/gallery/page.tsx`, `src/app/(frontend)/gallery/[album]/page.tsx` (`notFound()` for unknown albums), and `src/app/(frontend)/videos/page.tsx`
- [x] Update `src/app/(frontend)/globals.css` with responsive gallery grid, lightbox overlay, and tap-to-load video styles using `--emc-*` tokens and `>= 44×44 px` controls
- **Reference:** REQ-3, REQ-5
- **Files:** `src/app/(frontend)/gallery/page.tsx`, `src/app/(frontend)/gallery/[album]/page.tsx`, `src/app/(frontend)/videos/page.tsx`, `src/app/(frontend)/globals.css`
- **Verification:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` exit `0`
- **Status:** done

---

### Group 5: Comprehensive Tests & Full Verification

**parallel: false**
**depends_on: Group 4**

#### Task 5.1: Complete `tests/mediaGallery.test.ts` and run full verification
- [x] Complete `tests/mediaGallery.test.ts` testing all `AC-1`..`AC-3` & Test Checklist items (`400/800/1200/2000` AVIF/WebP focal-point transforms with zero EXIF, HTTP `422` missing alt-text / unrecorded consent block in Admin + API, interrupted 100-photo batch resume with 0 loss, `/gallery` lightbox + shareable link + `/videos` tap-to-load `youtube-nocookie.com` & `<= 3 MB` clip cap, and 1-hour consent withdrawal purge)
- [x] Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `npm test`
- **Reference:** REQ-1..REQ-6
- **Files:** `tests/mediaGallery.test.ts`
- **Verification:** All 4 verification commands exit `0` with zero failures (`10` test files, `89/89` tests passed)
- **Status:** done

---

## Dependencies

```text
Group 1 (Consent Guard + AVIF/WebP Transform Pipeline, parallel: true)
         ↓
Group 2 (Resumable 100-Photo Bulk Upload + 1-Hour Purge, parallel: true)
         ↓
Group 3 (Payload Media Collections + Protected APIs, parallel: false)
         ↓
Group 4 (/gallery, /gallery/[album], /videos, Lightbox, Video Facade, parallel: false)
         ↓
Group 5 (Media Gallery Tests & Full Verification, parallel: false)
```

## Definition of Done

- [x] All tasks marked `Status: done`
- [x] `npm run build` — zero errors
- [x] `npm run lint` — zero errors
- [x] `npm test` — all pass
- [x] All REQ-IDs (`REQ-1`..`REQ-6`) addressed

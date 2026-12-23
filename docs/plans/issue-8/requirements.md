# Requirements — Issue #8: Consent-Gated Media Galleries, AVIF/WebP Pipeline & 1-Hour Purge

## Context & Scope

Implement Eedhal Trust's public `/gallery`, `/gallery/{album}`, and `/videos` experiences backed by Payload CMS `MediaAlbums` & `MediaItems` collections, consent & Juvenile Justice Act §74 safeguarding gates, a `sharp` multi-size focal-point AVIF/WebP transform pipeline (`400`, `800`, `1200`, `2000` px), resumable `100`-photo (`<= 25 MB` each) bulk upload tracking, and automated `<= 60`-minute consent withdrawal purge & cache invalidation.

This specification translates GitHub Issue `#8` (`v0.2 — Guided Tour, Media Galleries & Public Pages`) and SRS FR-6 (`MED-01`–`MED-10`) into verifiable requirements.

---

## Functional Requirements

### REQ-1: Mandatory Consent & Alt-Text Safeguarding Gate (`AC-1`, `MED-01`, `MED-02`)
- Attempting to publish any photo or video (`published = true`) without non-empty `altText` **OR** with `consentStatus !== 'recorded'` **SHALL** be blocked in both Payload Admin hooks (`APIError` HTTP `422`) and `/api/media/items` (`422` / `400`).
- Depicting minors (`minorDepicted = true`) **SHALL** require explicit guardian consent documentation (`consentRef`) alongside `consentStatus === 'recorded'` (Juvenile Justice Act §74 safeguarding).
- Public gallery repositories **SHALL** strictly exclude any item where `published !== true`, `consentStatus !== 'recorded'`, or `altText.trim() === ''`.
- **Priority:** High

### REQ-2: Multi-Size Focal-Point AVIF/WebP Pipeline (`AC-2`, `MED-04`, `MED-05`, `MED-10`)
- Uploaded gallery photos **SHALL** strip embedded EXIF/GPS tags via `sharp` and produce `avif` and `webp` derivatives at widths `400`, `800`, `1200`, and `2000` px (`8` variants per source).
- Resizing **SHALL** honor admin-configured normalized focal points `{ x, y }` (`0..1`, default `0.5, 0.5`) so faces and key subjects stay centered in crops.
- **Priority:** High

### REQ-3: Privacy-Enhanced Video & Captions (`AC-2`, `MED-07`, `MED-08`)
- Video items on `/videos` and gallery albums **SHALL** either:
  - Normalize YouTube links strictly to tap-to-load `https://www.youtube-nocookie.com/embed/{id}?rel=0` (rendering poster + play button with zero third-party iframe requests until user click), **OR**
  - Host local clips capped at `<= 3 MB` (`3_145_728` bytes) with accessible captions (`captionsText` / `<track kind="captions">`).
- **Priority:** High

### REQ-4: Resumable 100-Photo Bulk Upload (`MED-03`)
- Bulk upload sessions (`POST /api/media/bulk-upload`) **SHALL** accept up to `100` photos per batch (`<= 25 MB` each), enforce staff MFA + `media` RBAC, track per-item `clientItemId` upload status, and resume interrupted batches seamlessly with zero lost or duplicated items.
- **Priority:** High

### REQ-5: Accessible Gallery Routes & Lightbox (`MED-06`)
- `/gallery`, `/gallery/{album}`, and `/videos` **SHALL** render clean server-rendered albums and media grids styled with `emc-design-system` tokens.
- Selecting any gallery photo **SHALL** open an accessible lightbox (`role="dialog"`) supporting `ArrowLeft`/`ArrowRight` navigation, `Escape` close, touch swipe navigation, focus restoration, and shareable `?photo={id}` deep links.
- **Priority:** High

### REQ-6: 1-Hour Consent Withdrawal Unpublish & Cache/CDN Purge (`AC-3`, `MED-09`)
- **WHEN** consent for a media item changes to `'withdrawn'`, **THE SYSTEM SHALL** immediately mark `published = false`, enqueue a high-priority `'media_consent_purge'` job targeting `<= 60` minutes (`3_600_000` ms) completion deadline, purge public derivative keys, record a `SETTINGS_EDIT` audit event, and invalidate `/gallery`, `/gallery/{album}`, and `/videos` caches.
- **Priority:** High

---

## Non-Functional Requirements

- **NFR-1 (Zero-JS Browsing Fallback):** `/gallery`, `/gallery/{album}`, and `/videos` remain readable and shareable via `?photo={id}` query links even when JavaScript is disabled.
- **NFR-2 (Data Residency & Privacy):** No unconsented image buffers or third-party YouTube iframes are exposed before consent verification or user click.
- **NFR-3 (Strict Accessibility & Reduced Motion):** Lightbox controls and video play triggers meet `>= 44×44 px` touch targets and respect `@media (prefers-reduced-motion: reduce)`.

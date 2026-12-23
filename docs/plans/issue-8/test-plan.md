# Test Plan — Issue #8: Consent-Gated Media Galleries, AVIF/WebP Pipeline & 1-Hour Purge

## Traceability Matrix

| Test ID | Category | Requirement / AC | Scenario & Expected Result |
|---|---|---|---|
| `MG-01` | Happy path | `REQ-2`, `AC-2` | `sharp` pipeline produces `400`, `800`, `1200`, `2000` px `avif` + `webp` derivatives (`8` outputs) honoring focal points with zero EXIF/GPS tags |
| `MG-02` | Happy path | `REQ-5` | `/gallery`, `/gallery/{album}`, and lightbox shareable deep-links (`?photo={id}`) render consented photos with Prev/Next/Escape keyboard & swipe accessibility |
| `MG-03` | Happy path | `REQ-3`, `AC-2` | `PrivacyVideoCard` normalizes YouTube URLs to tap-to-load `youtube-nocookie.com` facades (zero iframe on initial SSR) and renders `<= 3 MB` local clips with captions |
| `MG-04` | Happy path | `REQ-4` | Upload up to 100 photos (`<= 25 MB` each) via `BulkUploadSessionManager` cleanly completing and marking album ready |
| `MG-05` | Edge case | `REQ-4` | Simulating network failure mid-batch preserves completed items and resumes seamlessly with zero lost or duplicated items |
| `MG-06` | Edge case | `REQ-1`, `AC-1` | Public repository excludes unpublished items, missing alt text, and `consentStatus !== 'recorded'` |
| `MG-07` | Error case | `REQ-1`, `AC-1` | Publishing without non-empty alt text, with `consentStatus !== 'recorded'`, or depicting minors without guardian `consentRef` fails with HTTP `422` in both `MediaItems` Payload hook and `/api/media/items` |
| `MG-08` | Error case | `REQ-3`, `AC-2` | Local video clip `> 3 MB` (`> 3_145_728` bytes) or missing video captions is rejected (`422`) |
| `MG-09` | Error case | `REQ-6`, `AC-3` | Withdrawing consent immediately unpublishes item, purges public S3 derivative keys, calls cache invalidation (`revalidatePath`), enqueues `'media_consent_purge'` job (`<= 60` min deadline), and records audit log |
| `MG-10` | Integration | `REQ-1` | `payload.config.ts` registers `media-albums` and `media-items` collections with RBAC enforcing `media` permissions |

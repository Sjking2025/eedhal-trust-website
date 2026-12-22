# Requirements — Issue #3: Implement India S3 storage buckets, EXIF stripping, and signed URL service

> **Source artifact** for the Paadhai SDLC pipeline. EARS-format acceptance criteria with stable REQ-IDs that downstream skills (`dev-test`, `dev-implement`, `dev-audit`) reference directly.

## Overview

Configure separate public and private India-region S3-compatible storage adapters with `sharp`-based EXIF/GPS stripping for public media derivatives, streaming multipart uploads up to 25 MB+, and 15-minute expiring signed URLs for private documents.

## Context

Per `docs/srs.md` (§3 FR-6 `MED-04`, §4, §5, and §7 Data Residency) and Milestone `v0.1 — Foundation, Database & Admin Core`, Eethal Trust must store all media and sensitive donor/receipt files inside India (Mumbai `ap-south-1` or Hyderabad `ap-south-2`), strip GPS/device EXIF from public gallery assets while retaining originals privately, and serve private objects exclusively via time-limited signed URLs.

## Acceptance Criteria

### REQ-1: India-Region Endpoint and Bucket Separation
The system shall validate storage configuration against an explicit India-region allowlist (`ap-south-1`, `ap-south-2`) and distinct public/private bucket names; when a non-India region or identical public/private bucket name is supplied, the system shall throw `StorageConfigError`.

### REQ-2: Private Bucket Encryption and ACL Guard
The system shall enforce `ACL: 'private'` and server-side encryption (`'AES256'` or `'aws:kms'`) on all private bucket uploads; the system shall NOT allow public ACL overrides (`public-read`, `public-read-write`) or unencrypted uploads on private objects and shall reject such requests with `StorageSecurityError`.

### REQ-3: 15-Minute Maximum Signed URL Service
When generating download access for a private bucket key, the system shall return an S3 presigned `GET` URL expiring in at most `900` seconds (default `900` seconds / 15 minutes), and shall reject TTL values `<= 0` or `> 900` seconds.

### REQ-4: EXIF/GPS Stripping and Dual-Bucket Media Upload
When processing public media images (`uploadMediaWithOriginal`), the system shall upload the untouched original object to the private bucket and write a `sharp`-processed public derivative (`.rotate()` applied without `.withMetadata()`) containing zero EXIF/GPS tags to the public bucket.

### REQ-5: Streaming Multipart Upload Support (25 MB+)
When uploading large payloads (`Buffer` or `Readable` streams up to `25 MB` and beyond), the system shall stream multipart parts via `@aws-sdk/lib-storage` `Upload` (`partSize: 5 MiB`, `queueSize: 4`) without buffering entire streams in memory.

### REQ-6: Object Key Sanitization
The system shall sanitize S3 object keys and reject path traversal segments (`..`), leading slashes, backslashes, control characters, and null bytes with `StorageValidationError`.

### REQ-7: Storage Environment Documentation
The system shall document `S3_REGION`, `S3_ENDPOINT`, `S3_PUBLIC_BUCKET`, `S3_PRIVATE_BUCKET`, `S3_PUBLIC_BASE_URL`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` in `.env.example` using placeholder values only.

### REQ-8: Build and Test Independence
The system shall execute `npx tsc --noEmit`, `{config.stack.lint_cmd}`, `{config.stack.build_cmd}`, and `{config.stack.test_cmd}` with exit code `0` without requiring a live S3 endpoint, while gating live S3/MinIO HTTP `403` integration checks on `TEST_S3_ENDPOINT`.

## Definitions

- **India S3 Region Allowlist**: `ap-south-1` (Mumbai) and `ap-south-2` (Hyderabad), matching SRS §7 Data Residency.
- **Public Derivative**: Resized/transcoded WebP, AVIF, or JPEG image with all EXIF, IPTC, XMP, and GPS tags stripped.
- **Presigned GET URL**: Time-limited HMAC-signed S3 URL valid for `<= 900` seconds (`15` minutes).

## Assumptions

- Production deploys against AWS S3 Mumbai/Hyderabad or an S3-compatible India object store supporting `@aws-sdk/client-s3` v3.
- Bulk 100-photo gallery UI, resumable client upload orchestration, and 1-hour CDN cache purge (`MED-03`, `MED-09`) build on top of this service in v0.2.

## Non-Functional Requirements (optional)

- **Security**: S3 credential secrets (`S3_SECRET_ACCESS_KEY`) must never appear in thrown error messages or returned metadata.
- **Performance**: Streaming multipart uploads (`5 MiB` part size) keep heap overhead bounded during 25 MB uploads.

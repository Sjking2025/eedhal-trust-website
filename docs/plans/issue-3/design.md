# Design — Issue #3: Implement India S3 storage buckets, EXIF stripping, and signed URL service

> **Source artifact** for the Paadhai SDLC pipeline. Architecture, data structures, decisions. Each design choice references the REQ-IDs from `requirements.md` it satisfies.

## Overview

Build a residency-enforced, dual-bucket India S3 storage module under `src/storage/` using `@aws-sdk/client-s3`, `@aws-sdk/lib-storage`, `@aws-sdk/s3-request-presigner`, and `sharp` to strip EXIF/GPS tags on public media derivatives while securing private originals, PAN/ID documents, and Form 114 PDFs behind `AES256` encryption and `<= 15`-minute presigned URLs.

## Architecture

```text
src/storage/
├── storageTypes.ts       # Errors (StorageConfigError, StorageSecurityError, StorageValidationError), interfaces, constants
├── s3Config.ts           # India region allowlist (ap-south-1, ap-south-2) & env loader/validator
├── keySanitizer.ts       # Safe S3 key normalization & path traversal / null-byte rejection
├── exifStripper.ts       # sharp-based EXIF/GPS stripper (.rotate(), zero .withMetadata()) + metadata checker
├── s3StorageService.ts   # IndiaS3StorageService: streaming multipart Upload, private ACL/SSE guards, dual media upload, 15-min presign
└── index.ts              # Barrel exports & factory helper createIndiaS3StorageFromEnv()
```

## Data Structures / API Contracts

```typescript
// src/storage/storageTypes.ts — supports REQ-1, REQ-2, REQ-3, REQ-4, REQ-5, REQ-6
export const INDIA_S3_REGIONS = ['ap-south-1', 'ap-south-2'] as const;
export type IndiaS3Region = (typeof INDIA_S3_REGIONS)[number];
export const MAX_SIGNED_URL_TTL_SECONDS = 900;

export interface IndiaS3Config {
  region: IndiaS3Region;
  endpoint?: string;
  forcePathStyle?: boolean;
  publicBucket: string;
  privateBucket: string;
  publicBaseUrl?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  kmsKeyId?: string;
}

export interface PrivateUploadInput {
  key: string;
  body: Buffer | Uint8Array | NodeJS.ReadableStream;
  contentType: string;
  aclOverride?: string;
  disableEncryption?: boolean;
  metadata?: Record<string, string>;
}

export interface MediaUploadInput {
  baseKey: string;
  originalBuffer: Buffer;
  originalContentType: string;
  derivativeFormat?: 'webp' | 'avif' | 'jpeg';
  maxWidthPx?: number;
}

export interface DualMediaUploadResult {
  privateOriginalKey: string;
  publicDerivativeKey: string;
  publicUrl: string;
  strippedExifBytes: number;
}
```

## Flow

1. **Configuration Validation (`s3Config.ts`)**: Reads `S3_*` config, validates `region` is in `['ap-south-1', 'ap-south-2']`, ensures `publicBucket !== privateBucket`, and rejects non-India endpoints (`us-east-1`, etc.) — satisfies REQ-1, REQ-7.
2. **EXIF/GPS Stripping (`exifStripper.ts`)**: Runs `sharp(buffer).rotate().resize(...)` into `webp`/`avif`/`jpeg` without `.withMetadata()`, returning a derivative buffer with zero `exif` metadata — satisfies REQ-4.
3. **Private & Streaming Uploads (`s3StorageService.ts`)**: Sanitizes keys (`keySanitizer.ts`), rejects any `aclOverride !== 'private'` or `disableEncryption === true` with `StorageSecurityError`, and streams via `@aws-sdk/lib-storage` `Upload` (`partSize: 5 MiB`, `queueSize: 4`) with `ACL: 'private'` and `ServerSideEncryption: 'AES256'` (or `'aws:kms'`) — satisfies REQ-2, REQ-5, REQ-6.
4. **15-Minute Presigned URLs (`s3StorageService.ts`)**: Validates `0 < expiresInSeconds <= 900` and invokes `@aws-sdk/s3-request-presigner` `getSignedUrl` with `GetObjectCommand` targeting `privateBucket` — satisfies REQ-3.

## Key Design Decisions

### Decision 1: `@aws-sdk/*@^3.1195.0` + `@aws-sdk/lib-storage` Streaming Multipart Upload
**Chosen:** Use modular AWS SDK v3 packages (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/lib-storage`) with injectable S3 client/presigner hooks for deterministic unit tests.
**Why:** Satisfies REQ-3, REQ-5, REQ-8 cleanly in TypeScript with minimal bundle footprint and bounded memory on 25 MB streams.
**Alternatives rejected:** `aws-sdk` v2 (EOL/monolithic); raw `PutObjectCommand` only (fails on unbuffered `Readable` streams without `Content-Length`).

### Decision 2: `sharp` `.rotate()` Without `.withMetadata()` for EXIF/GPS Stripping
**Chosen:** Use existing `sharp` (`^0.35.6`) dependency to auto-orient pixels via `.rotate()` and strip all EXIF/GPS/IPTC/XMP headers by omitting `.withMetadata()`.
**Why:** Satisfies REQ-4 with zero extra native dependencies; `sharp` removes all EXIF segments by default.
**Alternatives rejected:** Manual JPEG APP1 marker slicing (brittle across PNG/WebP/AVIF and ignores orientation).

**ADR Status:** ADR declined (object storage architecture and residency already defined in `docs/srs.md` §4, §5, §7).

## Security Considerations

### Attack Surfaces
- **Private Object Exposure**: Critical — public ACL overrides or unencrypted writes leaking PAN/passport/receipt files.
- **Data Residency Violation**: High — S3 region set outside India (`ap-south-1`/`ap-south-2`).
- **EXIF GPS Leakage**: High — beneficiary/location coordinates surviving into public gallery images.
- **Key Traversal**: Medium — `../` or null bytes escaping intended prefix.

### Mitigations
- Explicit `StorageSecurityError` on any non-`'private'` ACL or `disableEncryption` on private uploads (REQ-2).
- `INDIA_S3_REGIONS` check rejects non-India regions and region-mismatched endpoints (REQ-1).
- `sharp` strips all EXIF/GPS tags before public bucket upload; unit test injects a real JPEG with GPS IFD and asserts `metadata.exif === undefined` (REQ-4).
- `sanitizeStorageKey()` rejects `..`, `\`, leading `/`, empty segments, and control characters (REQ-6).

### Security Checklist
- [x] Keys sanitized before S3 API calls (REQ-6)
- [x] Private uploads locked to `ACL: 'private'` + SSE (REQ-2)
- [x] Presigned URLs capped at `<= 900s` (REQ-3)
- [x] India region residency enforced (REQ-1)
- [x] No secret keys echoed in errors (REQ-7)

## Testing Strategy Outline (optional)

- Vitest tests run unconditionally using real `sharp` image buffers (creating a JPEG with embedded EXIF/GPS bytes and verifying zero EXIF survives stripping), 25 MB `Readable` stream upload verification via mock `Upload`/S3 transport, ACL/encryption/TTL/key-traversal rejection tests, and India-region enforcement tests; live S3 HTTP `403` verification gates on `TEST_S3_ENDPOINT`.

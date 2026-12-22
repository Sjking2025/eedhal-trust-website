## Test Plan — Issue #3: Implement India S3 storage buckets, EXIF stripping, and signed URL service

### Test Framework: Vitest (`vitest@^4.1.12`)

### Trace Anchor
Each test cites the REQ-ID it verifies. REQ coverage:
- REQ-1: 2
- REQ-2: 2
- REQ-3: 2
- REQ-4: 1
- REQ-5: 1
- REQ-6: 1
- REQ-7: 1
- REQ-8: 2

### Test Cases

#### Happy Path
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 1 | REQ-1 | unit | `validateIndiaS3Config` accepts `ap-south-1` and `ap-south-2` with distinct buckets | `{ region: 'ap-south-1', publicBucket: 'et-pub', privateBucket: 'et-priv' }` | Returns normalized `IndiaS3Config` |
| 2 | REQ-4 | integration | Real JPEG with GPS EXIF strips all EXIF tags on public derivative while keeping untouched original in private bucket | Synthetic `sharp` JPEG with EXIF IFD | Private object receives original buffer; public derivative has `exif === undefined` |
| 3 | REQ-3 | unit | `getPrivateSignedUrl` generates presigned `GET` URL targeting `privateBucket` with default `900s` expiry | Private key `'receipts/2026/r1.pdf'` | Calls presigner with `Bucket: privateBucket`, `expiresIn: 900` |
| 4 | REQ-7 | unit | `.env.example` documents `S3_*` configuration variables with placeholders | Read `.env.example` | Contains `S3_REGION`, `S3_ENDPOINT`, `S3_PUBLIC_BUCKET`, `S3_PRIVATE_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` |

#### Edge Cases
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|----------|
| 5 | REQ-5 | integration | Streaming 25 MB `Readable` payload uploads chunked (`partSize: 5 MiB`, `queueSize: 4`) via multipart `Upload` without buffering error | 25 MiB `Readable` stream (`26_214_400` bytes) | Multipart uploader receives stream + `partSize: 5242880`, completes cleanly |
| 6 | REQ-8 | unit | Suite executes cleanly when `TEST_S3_ENDPOINT` is unset | Unset `TEST_S3_ENDPOINT` | Unit tests pass; live S3 test gates cleanly |

#### Error / Failure Cases
| # | REQ | Type | Description | Input | Expected |
|---|-----|------|-------------|-------|---------|
| 7 | REQ-1 | unit | Non-India region (`us-east-1`) or identical public/private bucket fails config validation | `{ region: 'us-east-1', ... }` & equal bucket names | Throws `StorageConfigError` without echoing secrets |
| 8 | REQ-2 | unit | Private upload rejects `aclOverride: 'public-read'` and `disableEncryption: true` | `{ aclOverride: 'public-read' }` / `{ disableEncryption: true }` | Throws `StorageSecurityError` before calling S3 |
| 9 | REQ-3 | unit | Signed URL rejects TTL `<= 0` or `> 900` seconds | `expiresInSeconds: 0`, `901` | Throws `StorageValidationError` |
| 10 | REQ-6 | unit | Key sanitizer rejects traversal (`../`), leading `/`, backslashes, and null bytes | `'../secret.pdf'`, `'/etc/passwd'`, `'a\\b'`, `'a\0b'` | Throws `StorageValidationError` |
| 11 | REQ-2 | integration | Live S3 unauthenticated `GET` to private object key returns HTTP `403` *(runs when `TEST_S3_ENDPOINT` is set)* | Unsigned `fetch` to private bucket object URL | HTTP `403` Forbidden |
| 12 | REQ-8 | unit | Missing `S3_SECRET_ACCESS_KEY` or error never echoes secret values in diagnostic message | Partial env / invalid config with secret present | Thrown error does not contain secret value |

### Coverage Target
- New code: 80% line coverage
- Critical paths (`s3Config.ts`, `keySanitizer.ts`, `exifStripper.ts`, `s3StorageService.ts`): 100% branch coverage
- All REQ-IDs from `requirements.md` addressed

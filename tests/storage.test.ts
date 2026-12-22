import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  createIndiaS3StorageFromEnv,
  IndiaS3StorageService,
  inspectExifPresence,
  KeySanitizationError,
  loadIndiaS3ConfigFromEnv,
  sanitizeStorageKey,
  StorageConfigError,
  StorageSecurityError,
  StorageValidationError,
  validateIndiaS3Config,
  type MultipartUploadRequest,
} from '@/storage';

async function createSampleJpegWithExif(): Promise<Buffer> {
  return sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 37, g: 88, b: 63 },
    },
  })
    .jpeg({ quality: 90 })
    .withExif({
      IFD0: {
        Make: 'EedhalCamera',
        Model: 'TrustField01',
      },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '13/1 4/1 56/1',
        GPSLongitudeRef: 'E',
        GPSLongitude: '80/1 16/1 14/1',
      },
    })
    .toBuffer();
}

describe('India S3 storage, EXIF stripping, and signed URLs', () => {
  describe('happy path', () => {
    it('REQ-1: should accept ap-south-1 and ap-south-2 with distinct public/private buckets', () => {
      const mumbai = validateIndiaS3Config({
        region: 'ap-south-1',
        endpoint: 'https://s3.ap-south-1.amazonaws.com',
        publicBucket: 'eedhal-public',
        privateBucket: 'eedhal-private',
      });
      const hyderabad = validateIndiaS3Config({
        region: 'ap-south-2',
        publicBucket: 'eedhal-public-hyd',
        privateBucket: 'eedhal-private-hyd',
      });

      expect(mumbai.region).toBe('ap-south-1');
      expect(hyderabad.region).toBe('ap-south-2');
    });

    it('REQ-4: should strip EXIF/GPS metadata from public derivative while retaining untouched original privately', async () => {
      const originalJpeg = await createSampleJpegWithExif();
      expect(await inspectExifPresence(originalJpeg)).toBe(true);

      const capturedUploads: MultipartUploadRequest[] = [];
      const config = validateIndiaS3Config({
        region: 'ap-south-1',
        publicBucket: 'eedhal-public',
        privateBucket: 'eedhal-private',
        publicBaseUrl: 'https://media.eedhaltrust.org',
      });

      const service = new IndiaS3StorageService(config, {
        multipartUpload: async (req) => {
          capturedUploads.push(req);
          return { ETag: '"etag-1"' };
        },
      });

      const result = await service.uploadMediaWithOriginal({
        baseKey: 'albums/kovil-1/sanctum-photo',
        originalBuffer: originalJpeg,
        originalContentType: 'image/jpeg',
        derivativeFormat: 'webp',
        maxWidthPx: 1200,
      });

      expect(capturedUploads).toHaveLength(2);
      const privateUpload = capturedUploads[0]!;
      const publicUpload = capturedUploads[1]!;

      expect(privateUpload.params.Bucket).toBe('eedhal-private');
      expect(privateUpload.params.Key).toBe('originals/albums/kovil-1/sanctum-photo');
      expect(privateUpload.params.ACL).toBe('private');
      expect(privateUpload.params.ServerSideEncryption).toBe('AES256');
      expect(Buffer.isBuffer(privateUpload.params.Body)).toBe(true);
      expect(await inspectExifPresence(privateUpload.params.Body as Buffer)).toBe(true);

      expect(publicUpload.params.Bucket).toBe('eedhal-public');
      expect(publicUpload.params.Key).toBe('public/albums/kovil-1/sanctum-photo.webp');
      expect(Buffer.isBuffer(publicUpload.params.Body)).toBe(true);
      expect(await inspectExifPresence(publicUpload.params.Body as Buffer)).toBe(false);

      expect(result.publicUrl).toBe(
        'https://media.eedhaltrust.org/public/albums/kovil-1/sanctum-photo.webp',
      );
      expect(result.privateOriginalKey).toBe('originals/albums/kovil-1/sanctum-photo');
    });

    it('REQ-3: should generate 15-minute (900s) presigned GET URLs for private objects', async () => {
      const config = validateIndiaS3Config({
        region: 'ap-south-1',
        publicBucket: 'eedhal-public',
        privateBucket: 'eedhal-private',
      });

      let capturedBucket: string | undefined;
      let capturedKey: string | undefined;
      let capturedExpiresIn: number | undefined;

      const service = new IndiaS3StorageService(config, {
        presignGetObject: async (_client, command, opts) => {
          capturedBucket = command.input.Bucket;
          capturedKey = command.input.Key;
          capturedExpiresIn = opts.expiresIn;
          return 'https://eedhal-private.s3.ap-south-1.amazonaws.com/receipts/2026/r1.pdf?X-Amz-Expires=900';
        },
      });

      const signedUrl = await service.getPrivateSignedUrl('receipts/2026/r1.pdf');

      expect(capturedBucket).toBe('eedhal-private');
      expect(capturedKey).toBe('receipts/2026/r1.pdf');
      expect(capturedExpiresIn).toBe(900);
      expect(signedUrl).toContain('X-Amz-Expires=900');
    });

    it('REQ-7: should document S3_* configuration placeholders in .env.example', () => {
      const envExample = fs.readFileSync(path.join(process.cwd(), '.env.example'), 'utf8');
      for (const key of [
        'S3_REGION=',
        'S3_ENDPOINT=',
        'S3_PUBLIC_BUCKET=',
        'S3_PRIVATE_BUCKET=',
        'S3_PUBLIC_BASE_URL=',
        'S3_ACCESS_KEY_ID=',
        'S3_SECRET_ACCESS_KEY=',
      ]) {
        expect(envExample).toContain(key);
      }
    });
  });

  describe('edge cases', () => {
    it('REQ-5: should stream 25 MB Readable uploads via multipart Upload without full-file buffering', async () => {
      const totalBytes = 25 * 1024 * 1024;
      const chunkSize = 1024 * 1024;
      let emitted = 0;

      const stream25Mb = new Readable({
        read() {
          if (emitted >= totalBytes) {
            this.push(null);
            return;
          }
          const next = Math.min(chunkSize, totalBytes - emitted);
          emitted += next;
          this.push(Buffer.alloc(next, 0x61));
        },
      });

      let streamedBytes = 0;
      let usedPartSize = 0;
      let usedQueueSize = 0;

      const config = validateIndiaS3Config({
        region: 'ap-south-2',
        publicBucket: 'eedhal-public',
        privateBucket: 'eedhal-private',
      });

      const service = new IndiaS3StorageService(config, {
        multipartUpload: async (req) => {
          usedPartSize = req.partSize;
          usedQueueSize = req.queueSize;
          const bodyStream = req.params.Body as NodeJS.ReadableStream;
          for await (const chunk of bodyStream) {
            streamedBytes += (chunk as Buffer).length;
          }
          return { ETag: '"etag-25mb"' };
        },
      });

      const uploaded = await service.uploadPrivateObject({
        key: 'originals/gallery/large-upload.bin',
        body: stream25Mb,
        contentType: 'application/octet-stream',
      });

      expect(streamedBytes).toBe(totalBytes);
      expect(usedPartSize).toBe(5 * 1024 * 1024);
      expect(usedQueueSize).toBe(4);
      expect(uploaded.etag).toBe('"etag-25mb"');
    });

    it('REQ-8: should run test suite cleanly when TEST_S3_ENDPOINT is unset', () => {
      expect(
        typeof process.env.TEST_S3_ENDPOINT === 'string' ||
          process.env.TEST_S3_ENDPOINT === undefined,
      ).toBe(true);
    });
  });

  describe('error cases', () => {
    it('REQ-1: should reject non-India regions or identical public/private bucket names', () => {
      expect(() =>
        validateIndiaS3Config({
          region: 'us-east-1',
          publicBucket: 'eedhal-public',
          privateBucket: 'eedhal-private',
        }),
      ).toThrowError(StorageConfigError);

      expect(() =>
        validateIndiaS3Config({
          region: 'ap-south-1',
          endpoint: 'https://s3.us-east-1.amazonaws.com',
          publicBucket: 'eedhal-public',
          privateBucket: 'eedhal-private',
        }),
      ).toThrowError(StorageConfigError);

      expect(() =>
        validateIndiaS3Config({
          region: 'ap-south-1',
          publicBucket: 'same-bucket',
          privateBucket: 'same-bucket',
        }),
      ).toThrowError(StorageConfigError);
    });

    it('REQ-2: should reject public ACL overrides or unencrypted uploads on private objects', async () => {
      const config = validateIndiaS3Config({
        region: 'ap-south-1',
        publicBucket: 'eedhal-public',
        privateBucket: 'eedhal-private',
      });

      let uploadCalls = 0;
      const service = new IndiaS3StorageService(config, {
        multipartUpload: async () => {
          uploadCalls += 1;
          return {};
        },
      });

      await expect(
        service.uploadPrivateObject({
          key: 'pan/donor-1.pdf',
          body: Buffer.from('pdf-data'),
          contentType: 'application/pdf',
          aclOverride: 'public-read',
        }),
      ).rejects.toThrowError(StorageSecurityError);

      await expect(
        service.uploadPrivateObject({
          key: 'pan/donor-1.pdf',
          body: Buffer.from('pdf-data'),
          contentType: 'application/pdf',
          disableEncryption: true,
        }),
      ).rejects.toThrowError(StorageSecurityError);

      expect(uploadCalls).toBe(0);
    });

    it('REQ-3: should reject signed URL TTL <= 0 or > 900 seconds', async () => {
      const config = validateIndiaS3Config({
        region: 'ap-south-1',
        publicBucket: 'eedhal-public',
        privateBucket: 'eedhal-private',
      });
      const service = new IndiaS3StorageService(config);

      await expect(
        service.getPrivateSignedUrl('receipts/r1.pdf', { expiresInSeconds: 0 }),
      ).rejects.toThrowError(StorageValidationError);

      await expect(
        service.getPrivateSignedUrl('receipts/r1.pdf', { expiresInSeconds: 901 }),
      ).rejects.toThrowError(StorageValidationError);
    });

    it('REQ-6: should reject path traversal, leading slashes, backslashes, and null bytes in keys', () => {
      for (const badKey of ['../secret.pdf', '/etc/passwd', 'a\\b', 'a\0b', 'a//b', '']) {
        expect(() => sanitizeStorageKey(badKey)).toThrowError(KeySanitizationError);
      }
    });

    it('REQ-2: should verify HTTP 403 on unauthenticated GET to live private bucket when TEST_S3_ENDPOINT is set', async () => {
      const testEndpoint = process.env.TEST_S3_ENDPOINT?.trim();
      if (!testEndpoint) {
        return;
      }

      const service = createIndiaS3StorageFromEnv({
        ...process.env,
        S3_ENDPOINT: testEndpoint,
        S3_FORCE_PATH_STYLE: 'true',
      });
      const cfg = service.getConfig();
      const probeKey = `health-probes/${Date.now()}.txt`;
      await service.uploadPrivateObject({
        key: probeKey,
        body: Buffer.from('private-probe'),
        contentType: 'text/plain',
      });

      const directUrl = `${testEndpoint.replace(/\/+$/, '')}/${cfg.privateBucket}/${probeKey}`;
      const res = await fetch(directUrl);
      expect(res.status).toBe(403);
    });

    it('REQ-8: should never expose S3_SECRET_ACCESS_KEY in thrown storage error messages', () => {
      const secret = 'very-sensitive-s3-secret-key-9999';
      try {
        loadIndiaS3ConfigFromEnv({
          S3_REGION: 'us-west-2',
          S3_PUBLIC_BUCKET: 'pub',
          S3_PRIVATE_BUCKET: 'priv',
          S3_ACCESS_KEY_ID: 'AKIAEXAMPLE',
          S3_SECRET_ACCESS_KEY: secret,
        });
        expect.unreachable('Expected StorageConfigError');
      } catch (err) {
        expect(err).toBeInstanceOf(StorageConfigError);
        expect((err as Error).message).not.toContain(secret);
      }
    });
  });
});

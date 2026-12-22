export const INDIA_S3_REGIONS = ['ap-south-1', 'ap-south-2'] as const;

export type IndiaS3Region = (typeof INDIA_S3_REGIONS)[number];

export const MAX_SIGNED_URL_TTL_SECONDS = 900;

export const DEFAULT_MULTIPART_PART_SIZE_BYTES = 5 * 1024 * 1024;

export const DEFAULT_MULTIPART_QUEUE_SIZE = 4;

/**
 * Thrown when India S3 storage configuration is missing, malformed, or violates data-residency rules.
 */
export class StorageConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageConfigError';
  }
}

/**
 * Thrown when a storage operation violates private bucket ACL, encryption, or signed URL security invariants.
 */
export class StorageSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageSecurityError';
  }
}

/**
 * Thrown when an object key, upload payload, or image input fails validation.
 */
export class StorageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageValidationError';
  }
}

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

export interface PublicUploadInput {
  key: string;
  body: Buffer | Uint8Array | NodeJS.ReadableStream;
  contentType: string;
  cacheControl?: string;
  metadata?: Record<string, string>;
}

export interface UploadObjectResult {
  bucket: string;
  key: string;
  etag?: string;
  location?: string;
  publicUrl?: string;
}

export interface SignedUrlOptions {
  expiresInSeconds?: number;
  responseContentDisposition?: string;
  responseContentType?: string;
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

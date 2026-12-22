import {
  GetObjectCommand,
  S3Client,
  type PutObjectCommandInput,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  ExifStripError,
  stripImageExif,
} from './exifStripper';
import {
  KeySanitizationError,
  sanitizeStorageKey,
} from './keySanitizer';
import {
  DEFAULT_MULTIPART_PART_SIZE_BYTES,
  DEFAULT_MULTIPART_QUEUE_SIZE,
  MAX_SIGNED_URL_TTL_SECONDS,
  StorageSecurityError,
  StorageValidationError,
  type DualMediaUploadResult,
  type IndiaS3Config,
  type MediaUploadInput,
  type PrivateUploadInput,
  type PublicUploadInput,
  type SignedUrlOptions,
  type UploadObjectResult,
} from './storageTypes';

export interface MultipartUploadRequest {
  client: S3Client;
  params: PutObjectCommandInput;
  partSize: number;
  queueSize: number;
  leavePartsOnError: false;
}

export interface MultipartUploadResponse {
  ETag?: string;
  Location?: string;
}

export type MultipartUploadFn = (
  request: MultipartUploadRequest,
) => Promise<MultipartUploadResponse>;

export type PresignGetObjectFn = (
  client: S3Client,
  command: GetObjectCommand,
  options: { expiresIn: number },
) => Promise<string>;

export interface IndiaS3StorageDeps {
  s3Client?: S3Client;
  multipartUpload?: MultipartUploadFn;
  presignGetObject?: PresignGetObjectFn;
}

async function defaultMultipartUpload(
  request: MultipartUploadRequest,
): Promise<MultipartUploadResponse> {
  const upload = new Upload({
    client: request.client,
    params: request.params,
    partSize: request.partSize,
    queueSize: request.queueSize,
    leavePartsOnError: request.leavePartsOnError,
  });

  const completed = await upload.done();
  return {
    ETag: completed.ETag,
    Location: completed.Location,
  };
}

function createDefaultS3Client(config: IndiaS3Config): S3Client {
  const clientConfig: S3ClientConfig = {
    region: config.region,
  };

  if (config.endpoint) {
    clientConfig.endpoint = config.endpoint;
  }
  if (typeof config.forcePathStyle === 'boolean') {
    clientConfig.forcePathStyle = config.forcePathStyle;
  }
  if (config.accessKeyId && config.secretAccessKey) {
    clientConfig.credentials = {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    };
  }

  return new S3Client(clientConfig);
}

function validateSafeKey(rawKey: string): string {
  try {
    return sanitizeStorageKey(rawKey);
  } catch (error) {
    if (error instanceof KeySanitizationError) {
      throw new StorageValidationError(error.message);
    }
    throw error;
  }
}

function assertNonEmptyContentType(contentType: string): string {
  const trimmed = contentType?.trim() ?? '';
  if (!trimmed || !trimmed.includes('/')) {
    throw new StorageValidationError('contentType must be a valid MIME type');
  }
  return trimmed;
}

function assertUploadBody(
  body: Buffer | Uint8Array | NodeJS.ReadableStream,
): void {
  if (Buffer.isBuffer(body) || body instanceof Uint8Array) {
    if (body.byteLength === 0) {
      throw new StorageValidationError('Upload body must not be empty');
    }
    return;
  }
  if (body && typeof (body as NodeJS.ReadableStream).pipe === 'function') {
    return;
  }
  throw new StorageValidationError(
    'Upload body must be a non-empty Buffer, Uint8Array, or Readable stream',
  );
}

function buildPublicObjectUrl(config: IndiaS3Config, key: string): string {
  if (config.publicBaseUrl) {
    return `${config.publicBaseUrl}/${key}`;
  }
  if (config.endpoint) {
    return `${config.endpoint}/${config.publicBucket}/${key}`;
  }
  return `https://${config.publicBucket}.s3.${config.region}.amazonaws.com/${key}`;
}

/**
 * Residency-compliant dual-bucket S3 storage service for Eethal Trust.
 */
export class IndiaS3StorageService {
  private readonly config: IndiaS3Config;
  private readonly s3Client: S3Client;
  private readonly multipartUpload: MultipartUploadFn;
  private readonly presignGetObject: PresignGetObjectFn;

  constructor(config: IndiaS3Config, deps: IndiaS3StorageDeps = {}) {
    this.config = config;
    this.s3Client = deps.s3Client ?? createDefaultS3Client(config);
    this.multipartUpload = deps.multipartUpload ?? defaultMultipartUpload;
    this.presignGetObject =
      deps.presignGetObject ??
      ((client, command, opts) => getSignedUrl(client, command, opts));
  }

  public getConfig(): Readonly<IndiaS3Config> {
    return this.config;
  }

  /**
   * Streams an object to the private bucket, enforcing private ACL and server-side encryption.
   */
  public async uploadPrivateObject(
    input: PrivateUploadInput,
  ): Promise<UploadObjectResult> {
    if (input.aclOverride !== undefined && input.aclOverride !== 'private') {
      throw new StorageSecurityError(
        `Public ACL override "${input.aclOverride}" is forbidden on private bucket objects`,
      );
    }

    if (input.disableEncryption) {
      throw new StorageSecurityError(
        'Unencrypted uploads are forbidden on private bucket objects',
      );
    }

    const key = validateSafeKey(input.key);
    const contentType = assertNonEmptyContentType(input.contentType);
    assertUploadBody(input.body);

    const params: PutObjectCommandInput = {
      Bucket: this.config.privateBucket,
      Key: key,
      Body: input.body as PutObjectCommandInput['Body'],
      ContentType: contentType,
      ACL: 'private',
      ServerSideEncryption: this.config.kmsKeyId ? 'aws:kms' : 'AES256',
      ...(this.config.kmsKeyId ? { SSEKMSKeyId: this.config.kmsKeyId } : {}),
      ...(input.metadata ? { Metadata: input.metadata } : {}),
    };

    const result = await this.multipartUpload({
      client: this.s3Client,
      params,
      partSize: DEFAULT_MULTIPART_PART_SIZE_BYTES,
      queueSize: DEFAULT_MULTIPART_QUEUE_SIZE,
      leavePartsOnError: false,
    });

    return {
      bucket: this.config.privateBucket,
      key,
      etag: result.ETag,
      location: result.Location,
    };
  }

  /**
   * Streams a public derivative object to the public media bucket.
   */
  public async uploadPublicDerivative(
    input: PublicUploadInput,
  ): Promise<UploadObjectResult> {
    const key = validateSafeKey(input.key);
    const contentType = assertNonEmptyContentType(input.contentType);
    assertUploadBody(input.body);

    const params: PutObjectCommandInput = {
      Bucket: this.config.publicBucket,
      Key: key,
      Body: input.body as PutObjectCommandInput['Body'],
      ContentType: contentType,
      CacheControl:
        input.cacheControl ?? 'public, max-age=31536000, immutable',
      ...(input.metadata ? { Metadata: input.metadata } : {}),
    };

    const result = await this.multipartUpload({
      client: this.s3Client,
      params,
      partSize: DEFAULT_MULTIPART_PART_SIZE_BYTES,
      queueSize: DEFAULT_MULTIPART_QUEUE_SIZE,
      leavePartsOnError: false,
    });

    return {
      bucket: this.config.publicBucket,
      key,
      etag: result.ETag,
      location: result.Location,
      publicUrl: buildPublicObjectUrl(this.config, key),
    };
  }

  /**
   * Stores the untouched original privately and writes an EXIF/GPS-stripped derivative publicly.
   */
  public async uploadMediaWithOriginal(
    input: MediaUploadInput,
  ): Promise<DualMediaUploadResult> {
    const baseKey = validateSafeKey(input.baseKey);
    const originalContentType = assertNonEmptyContentType(
      input.originalContentType,
    );

    let stripped;
    try {
      stripped = await stripImageExif(input.originalBuffer, {
        format: input.derivativeFormat ?? 'webp',
        maxWidthPx: input.maxWidthPx,
      });
    } catch (error) {
      if (error instanceof ExifStripError) {
        throw new StorageValidationError(error.message);
      }
      throw error;
    }

    const privateOriginalKey = `originals/${baseKey}`;
    const publicDerivativeKey = `public/${baseKey}.${stripped.format}`;

    await this.uploadPrivateObject({
      key: privateOriginalKey,
      body: input.originalBuffer,
      contentType: originalContentType,
    });

    const publicResult = await this.uploadPublicDerivative({
      key: publicDerivativeKey,
      body: stripped.buffer,
      contentType: stripped.contentType,
    });

    return {
      privateOriginalKey,
      publicDerivativeKey,
      publicUrl:
        publicResult.publicUrl ??
        buildPublicObjectUrl(this.config, publicDerivativeKey),
      strippedExifBytes: stripped.originalHadExif
        ? Math.max(0, input.originalBuffer.length - stripped.buffer.length)
        : 0,
    };
  }

  /**
   * Generates a presigned GET URL for a private object capped at 15 minutes (900 seconds).
   */
  public async getPrivateSignedUrl(
    rawKey: string,
    options: SignedUrlOptions = {},
  ): Promise<string> {
    const key = validateSafeKey(rawKey);
    const expiresInSeconds =
      options.expiresInSeconds ?? MAX_SIGNED_URL_TTL_SECONDS;

    if (
      !Number.isInteger(expiresInSeconds) ||
      expiresInSeconds <= 0 ||
      expiresInSeconds > MAX_SIGNED_URL_TTL_SECONDS
    ) {
      throw new StorageValidationError(
        `expiresInSeconds must be an integer between 1 and ${MAX_SIGNED_URL_TTL_SECONDS}`,
      );
    }

    const command = new GetObjectCommand({
      Bucket: this.config.privateBucket,
      Key: key,
      ...(options.responseContentDisposition
        ? { ResponseContentDisposition: options.responseContentDisposition }
        : {}),
      ...(options.responseContentType
        ? { ResponseContentType: options.responseContentType }
        : {}),
    });

    return this.presignGetObject(this.s3Client, command, {
      expiresIn: expiresInSeconds,
    });
  }
}

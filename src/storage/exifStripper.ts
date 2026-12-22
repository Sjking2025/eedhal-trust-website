import sharp from 'sharp';

export type DerivativeFormat = 'webp' | 'avif' | 'jpeg';

export interface StripExifOptions {
  format?: DerivativeFormat;
  maxWidthPx?: number;
  quality?: number;
}

export interface StrippedImageResult {
  buffer: Buffer;
  format: DerivativeFormat;
  contentType: string;
  width: number;
  height: number;
  originalHadExif: boolean;
  outputHasExif: boolean;
}

export class ExifStripError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExifStripError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

const FORMAT_CONTENT_TYPES: Record<DerivativeFormat, string> = {
  webp: 'image/webp',
  avif: 'image/avif',
  jpeg: 'image/jpeg',
};

function assertNonEmptyBuffer(buffer: unknown, label: string): asserts buffer is Buffer {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ExifStripError(`${label} must be a non-empty Buffer`);
  }
}

/**
 * Checks whether an image buffer contains embedded EXIF metadata.
 */
export async function inspectExifPresence(buffer: Buffer): Promise<boolean> {
  assertNonEmptyBuffer(buffer, 'Image buffer');
  try {
    const meta = await sharp(buffer).metadata();
    return Boolean(meta.exif && meta.exif.length > 0);
  } catch (error) {
    if (error instanceof ExifStripError) {
      throw error;
    }
    const reason = error instanceof Error ? error.message : String(error);
    throw new ExifStripError(`Failed to inspect image EXIF metadata: ${reason}`);
  }
}

/**
 * Auto-orients an image and transcodes it to a public derivative with all EXIF/GPS tags stripped.
 */
export async function stripImageExif(
  inputBuffer: Buffer,
  options: StripExifOptions = {},
): Promise<StrippedImageResult> {
  assertNonEmptyBuffer(inputBuffer, 'Input image buffer');

  const format: DerivativeFormat = options.format ?? 'webp';
  const contentType = FORMAT_CONTENT_TYPES[format];
  if (!contentType) {
    throw new ExifStripError(`Unsupported derivative format: ${String(format)}`);
  }

  const quality = options.quality ?? 82;
  const originalHadExif = await inspectExifPresence(inputBuffer);

  try {
    // Auto-orient pixels from EXIF Orientation; sharp omits EXIF/GPS segments by default.
    let pipeline = sharp(inputBuffer).rotate();

    if (options.maxWidthPx && options.maxWidthPx > 0) {
      pipeline = pipeline.resize({
        width: options.maxWidthPx,
        withoutEnlargement: true,
      });
    }

    switch (format) {
      case 'webp':
        pipeline = pipeline.webp({ quality });
        break;
      case 'avif':
        pipeline = pipeline.avif({ quality });
        break;
      case 'jpeg':
        pipeline = pipeline.jpeg({ quality });
        break;
    }

    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    const outputHasExif = await inspectExifPresence(data);

    if (outputHasExif) {
      throw new ExifStripError('Stripped image output still contains EXIF metadata');
    }

    return {
      buffer: data,
      format,
      contentType,
      width: info.width,
      height: info.height,
      originalHadExif,
      outputHasExif,
    };
  } catch (error) {
    if (error instanceof ExifStripError) {
      throw error;
    }
    const reason = error instanceof Error ? error.message : String(error);
    throw new ExifStripError(`Failed to strip EXIF metadata from image: ${reason}`);
  }
}

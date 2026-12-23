import sharp from 'sharp';
import { inspectExifPresence } from '@/storage/exifStripper';
import { clampFocalPoint } from './consentGuard';
import {
  DERIVATIVE_FORMATS,
  DERIVATIVE_WIDTHS,
  MediaValidationError,
  type FocalPoint,
  type GeneratedDerivative,
  type ImageDerivativeFormat,
  type TransformImageOptions,
  type TransformPipelineResult,
} from './mediaTypes';

export interface CropRegion {
  left: number;
  top: number;
  width: number;
  height: number;
}

const FORMAT_MIME_TYPES: Record<ImageDerivativeFormat, 'image/avif' | 'image/webp'> = {
  avif: 'image/avif',
  webp: 'image/webp',
};

/**
 * Computes an integer crop rectangle centered as closely as possible on the normalized focal point.
 */
export function computeFocalCropRegion(
  sourceWidth: number,
  sourceHeight: number,
  targetAspectRatio: number,
  focalPoint: FocalPoint,
): CropRegion {
  if (
    sourceWidth <= 0 ||
    sourceHeight <= 0 ||
    !Number.isFinite(targetAspectRatio) ||
    targetAspectRatio <= 0
  ) {
    throw new MediaValidationError('Invalid image dimensions for focal crop computation');
  }

  const sourceAspect = sourceWidth / sourceHeight;
  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;

  if (sourceAspect > targetAspectRatio) {
    cropWidth = Math.max(1, Math.round(sourceHeight * targetAspectRatio));
  } else if (sourceAspect < targetAspectRatio) {
    cropHeight = Math.max(1, Math.round(sourceWidth / targetAspectRatio));
  }

  const centerX = focalPoint.x * sourceWidth;
  const centerY = focalPoint.y * sourceHeight;

  const maxLeft = Math.max(0, sourceWidth - cropWidth);
  const maxTop = Math.max(0, sourceHeight - cropHeight);

  const left = Math.min(maxLeft, Math.max(0, Math.round(centerX - cropWidth / 2)));
  const top = Math.min(maxTop, Math.max(0, Math.round(centerY - cropHeight / 2)));

  return {
    left,
    top,
    width: cropWidth,
    height: cropHeight,
  };
}

/**
 * Generates focal-point cropped AVIF and WebP derivatives at 400, 800, 1200, and 2000 px
 * with EXIF/GPS metadata completely stripped.
 */
export async function generateFocalPointDerivatives(
  inputBuffer: Buffer,
  options: TransformImageOptions = {},
): Promise<TransformPipelineResult> {
  if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
    throw new MediaValidationError('Input image buffer must be non-empty');
  }

  const focalPoint = clampFocalPoint(options.focalPoint);
  const widths = options.widths ?? DERIVATIVE_WIDTHS;
  const formats = options.formats ?? DERIVATIVE_FORMATS;
  const quality = Math.min(100, Math.max(10, Math.trunc(options.quality ?? 78)));
  const originalHadExif = await inspectExifPresence(inputBuffer);

  // Normalize orientation first so focal coordinates match visually oriented dimensions.
  const orientedBuffer = await sharp(inputBuffer).rotate().toBuffer();
  const orientedMeta = await sharp(orientedBuffer).metadata();
  const sourceWidth = orientedMeta.width ?? 0;
  const sourceHeight = orientedMeta.height ?? 0;

  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new MediaValidationError('Unable to resolve valid image dimensions');
  }

  const cropRegion =
    options.targetAspectRatio && options.targetAspectRatio > 0
      ? computeFocalCropRegion(
          sourceWidth,
          sourceHeight,
          options.targetAspectRatio,
          focalPoint,
        )
      : null;

  const derivatives: GeneratedDerivative[] = [];

  for (const width of widths) {
    for (const format of formats) {
      let pipeline = sharp(orientedBuffer);

      if (cropRegion) {
        pipeline = pipeline.extract(cropRegion);
      }

      pipeline = pipeline.resize({
        width,
        withoutEnlargement: true,
      });

      if (format === 'avif') {
        pipeline = pipeline.avif({ quality });
      } else {
        pipeline = pipeline.webp({ quality });
      }

      const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
      const hasExif = await inspectExifPresence(data);

      derivatives.push({
        width,
        format,
        contentType: FORMAT_MIME_TYPES[format],
        buffer: data,
        actualWidth: info.width,
        actualHeight: info.height,
        hasExif,
      });
    }
  }

  return {
    sourceWidth,
    sourceHeight,
    originalHadExif,
    focalPoint,
    derivatives,
  };
}

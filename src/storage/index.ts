import { loadIndiaS3ConfigFromEnv } from './s3Config';
import {
  IndiaS3StorageService,
  type IndiaS3StorageDeps,
} from './s3StorageService';

export * from './exifStripper';
export * from './keySanitizer';
export * from './s3Config';
export * from './s3StorageService';
export * from './storageTypes';

/**
 * Instantiates an India-residency S3 storage service directly from environment variables.
 */
export function createIndiaS3StorageFromEnv(
  source: Record<string, string | undefined> = process.env,
  deps?: IndiaS3StorageDeps,
): IndiaS3StorageService {
  const config = loadIndiaS3ConfigFromEnv(source);
  return new IndiaS3StorageService(config, deps);
}

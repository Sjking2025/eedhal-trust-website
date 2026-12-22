import {
  INDIA_S3_REGIONS,
  type IndiaS3Config,
  type IndiaS3Region,
  StorageConfigError,
} from './storageTypes';

export interface ValidateIndiaS3ConfigInput {
  region?: string;
  endpoint?: string;
  forcePathStyle?: boolean;
  publicBucket?: string;
  privateBucket?: string;
  publicBaseUrl?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  kmsKeyId?: string;
}

const AWS_REGION_IN_HOSTNAME_REGEX =
  /(?:^|[.-])((?:us|eu|ap|sa|ca|me|af|il|cn)-(?:gov-)?(?:north|south|east|west|central|northeast|northwest|southeast|southwest)-\d+)(?=$|[.-])/gi;

/**
 * Type guard verifying whether a region string belongs to the India S3 allowlist.
 */
export function isIndiaS3Region(region: string): region is IndiaS3Region {
  return (INDIA_S3_REGIONS as readonly string[]).includes(region);
}

function validateHttpUrl(rawUrl: string, fieldName: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new StorageConfigError(
      `Invalid ${fieldName}: must be a valid http: or https: URL.`,
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new StorageConfigError(
      `Invalid ${fieldName}: protocol must be http: or https:.`,
    );
  }

  return parsed;
}

function assertEndpointRegionResidency(endpointUrl: URL, configuredRegion: IndiaS3Region): void {
  const hostname = endpointUrl.hostname.toLowerCase();
  AWS_REGION_IN_HOSTNAME_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = AWS_REGION_IN_HOSTNAME_REGEX.exec(hostname)) !== null) {
    const hostRegion = match[1]?.toLowerCase();
    if (!hostRegion) {
      continue;
    }

    if (!isIndiaS3Region(hostRegion)) {
      throw new StorageConfigError(
        `Invalid S3_ENDPOINT: hostname "${hostname}" targets non-India region "${hostRegion}". Allowed India regions: ${INDIA_S3_REGIONS.join(', ')}.`,
      );
    }

    if (hostRegion !== configuredRegion) {
      throw new StorageConfigError(
        `Invalid S3_ENDPOINT: hostname "${hostname}" region "${hostRegion}" conflicts with configured S3_REGION "${configuredRegion}".`,
      );
    }
  }
}

function parseOptionalBooleanEnv(
  raw: string | undefined,
  envKey: string,
): boolean | undefined {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed === 'true' || trimmed === '1') {
    return true;
  }
  if (trimmed === 'false' || trimmed === '0') {
    return false;
  }
  throw new StorageConfigError(
    `Invalid ${envKey}: expected "true", "false", "1", or "0".`,
  );
}

/**
 * Validates India-region S3 configuration, bucket separation, endpoint residency, and credential pairing.
 */
export function validateIndiaS3Config(input: ValidateIndiaS3ConfigInput): IndiaS3Config {
  const region = input.region?.trim() ?? '';
  if (!region) {
    throw new StorageConfigError(
      `Missing required S3_REGION: must be an India region (${INDIA_S3_REGIONS.join(', ')}).`,
    );
  }

  if (!isIndiaS3Region(region)) {
    throw new StorageConfigError(
      `Invalid S3_REGION "${region}": only India regions (${INDIA_S3_REGIONS.join(', ')}) are permitted.`,
    );
  }

  const publicBucket = input.publicBucket?.trim() ?? '';
  if (!publicBucket) {
    throw new StorageConfigError(
      'Missing required S3_PUBLIC_BUCKET (publicBucket): a dedicated public bucket name is required.',
    );
  }

  const privateBucket = input.privateBucket?.trim() ?? '';
  if (!privateBucket) {
    throw new StorageConfigError(
      'Missing required S3_PRIVATE_BUCKET (privateBucket): a dedicated private bucket name is required.',
    );
  }

  if (publicBucket === privateBucket) {
    throw new StorageConfigError(
      'Invalid bucket configuration: S3_PUBLIC_BUCKET and S3_PRIVATE_BUCKET must be distinct.',
    );
  }

  const rawEndpoint = input.endpoint?.trim() ?? '';
  let endpoint: string | undefined;
  if (rawEndpoint) {
    const parsedEndpoint = validateHttpUrl(rawEndpoint, 'S3_ENDPOINT');
    assertEndpointRegionResidency(parsedEndpoint, region);
    endpoint = rawEndpoint.replace(/\/+$/, '');
  }

  const rawPublicBaseUrl = input.publicBaseUrl?.trim() ?? '';
  let publicBaseUrl: string | undefined;
  if (rawPublicBaseUrl) {
    validateHttpUrl(rawPublicBaseUrl, 'S3_PUBLIC_BASE_URL');
    publicBaseUrl = rawPublicBaseUrl.replace(/\/+$/, '');
  }

  const accessKeyId = input.accessKeyId?.trim() || undefined;
  const secretAccessKey = input.secretAccessKey?.trim() || undefined;

  if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
    throw new StorageConfigError(
      'Incomplete S3 credentials: S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY must both be provided together.',
    );
  }

  const kmsKeyId = input.kmsKeyId?.trim() || undefined;

  const config: IndiaS3Config = {
    region,
    publicBucket,
    privateBucket,
  };

  if (endpoint !== undefined) {
    config.endpoint = endpoint;
  }
  if (typeof input.forcePathStyle === 'boolean') {
    config.forcePathStyle = input.forcePathStyle;
  }
  if (publicBaseUrl !== undefined) {
    config.publicBaseUrl = publicBaseUrl;
  }
  if (accessKeyId !== undefined) {
    config.accessKeyId = accessKeyId;
  }
  if (secretAccessKey !== undefined) {
    config.secretAccessKey = secretAccessKey;
  }
  if (kmsKeyId !== undefined) {
    config.kmsKeyId = kmsKeyId;
  }

  return config;
}

/**
 * Loads and validates India S3 storage configuration from environment variables without exposing secrets in errors.
 */
export function loadIndiaS3ConfigFromEnv(
  source: Record<string, string | undefined> = process.env,
): IndiaS3Config {
  return validateIndiaS3Config({
    region: source.S3_REGION,
    endpoint: source.S3_ENDPOINT,
    forcePathStyle: parseOptionalBooleanEnv(
      source.S3_FORCE_PATH_STYLE,
      'S3_FORCE_PATH_STYLE',
    ),
    publicBucket: source.S3_PUBLIC_BUCKET,
    privateBucket: source.S3_PRIVATE_BUCKET,
    publicBaseUrl: source.S3_PUBLIC_BASE_URL,
    accessKeyId: source.S3_ACCESS_KEY_ID,
    secretAccessKey: source.S3_SECRET_ACCESS_KEY,
    kmsKeyId: source.S3_KMS_KEY_ID,
  });
}

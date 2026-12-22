export interface ServerEnv {
  DATABASE_URL: string;
  PAYLOAD_SECRET: string;
  NEXT_PUBLIC_SITE_URL: string;
  NODE_ENV: 'development' | 'test' | 'production';
}

export class MissingEnvError extends Error {
  public readonly missingKeys: readonly string[];

  constructor(missingKeys: readonly string[], detail?: string) {
    const keyList = missingKeys.join(', ');
    const guidance =
      detail ??
      'Copy .env.example to .env and configure valid runtime values before starting the server.';
    super(`Missing required server environment variable(s): ${keyList}. ${guidance}`);
    this.name = 'MissingEnvError';
    this.missingKeys = missingKeys;
  }
}

export class InvalidEnvError extends Error {
  public readonly invalidKeys: readonly string[];

  constructor(invalidKeys: readonly string[], message: string) {
    super(message);
    this.name = 'InvalidEnvError';
    this.invalidKeys = invalidKeys;
  }
}

function normalizeNodeEnv(raw: string | undefined): ServerEnv['NODE_ENV'] {
  if (raw === 'production' || raw === 'test' || raw === 'development') {
    return raw;
  }
  return 'development';
}

function normalizeDatabaseUrl(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) {
    return '';
  }
  if (!trimmed.startsWith('postgres://') && !trimmed.startsWith('postgresql://')) {
    throw new InvalidEnvError(
      ['DATABASE_URL'],
      'Invalid DATABASE_URL: must use a postgres:// or postgresql:// connection string.'
    );
  }
  return trimmed;
}

/**
 * Validates required runtime environment variables without ever echoing secret values.
 */
export function validateServerEnv(
  source: Record<string, string | undefined> = process.env
): ServerEnv {
  const missing: string[] = [];

  const databaseUrl = normalizeDatabaseUrl(source.DATABASE_URL);
  if (!databaseUrl) {
    missing.push('DATABASE_URL');
  }

  const payloadSecret = source.PAYLOAD_SECRET?.trim() ?? '';
  if (!payloadSecret) {
    missing.push('PAYLOAD_SECRET');
  }

  if (missing.length > 0) {
    throw new MissingEnvError(missing);
  }

  const siteUrl = source.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000';

  return {
    DATABASE_URL: databaseUrl,
    PAYLOAD_SECRET: payloadSecret,
    NEXT_PUBLIC_SITE_URL: siteUrl,
    NODE_ENV: normalizeNodeEnv(source.NODE_ENV),
  };
}

/**
 * Guards server/CMS runtime entrypoints so missing DATABASE_URL fails with a clear diagnostic.
 */
export function assertDatabaseUrlConfigured(
  source: Record<string, string | undefined> = process.env
): string {
  const databaseUrl = normalizeDatabaseUrl(source.DATABASE_URL);
  if (!databaseUrl) {
    throw new MissingEnvError(['DATABASE_URL']);
  }
  return databaseUrl;
}

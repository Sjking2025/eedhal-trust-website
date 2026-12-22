export class KeySanitizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KeySanitizationError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

function findControlCharacterIndex(value: string): number {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return i;
    }
  }
  return -1;
}

/**
 * Validates and normalizes an S3 object key, rejecting unsafe characters and path traversal.
 */
export function sanitizeStorageKey(rawKey: string): string {
  if (typeof rawKey !== 'string') {
    throw new KeySanitizationError('Storage key must be a string');
  }

  const controlIndex = findControlCharacterIndex(rawKey);
  if (controlIndex !== -1) {
    if (rawKey.charCodeAt(controlIndex) === 0x00) {
      throw new KeySanitizationError('Storage key must not contain null bytes');
    }
    throw new KeySanitizationError('Storage key must not contain ASCII control characters');
  }

  const normalized = rawKey.trim();
  if (normalized.length === 0) {
    throw new KeySanitizationError('Storage key must not be empty or whitespace-only');
  }

  if (normalized.startsWith('/')) {
    throw new KeySanitizationError('Storage key must not start with "/"');
  }

  if (normalized.endsWith('/')) {
    throw new KeySanitizationError('Storage key must not end with "/"');
  }

  if (normalized.includes('\\')) {
    throw new KeySanitizationError('Storage key must not contain backslashes ("\\")');
  }

  if (normalized.includes('//')) {
    throw new KeySanitizationError('Storage key must not contain empty path segments ("//")');
  }

  const segments = normalized.split('/');
  for (const segment of segments) {
    if (segment.length === 0) {
      throw new KeySanitizationError('Storage key must not contain empty path segments');
    }
    if (segment === '.' || segment === '..') {
      throw new KeySanitizationError(
        `Storage key must not contain path traversal segment "${segment}"`,
      );
    }
  }

  return segments.join('/');
}

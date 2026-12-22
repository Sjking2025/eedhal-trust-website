import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const DEFAULT_TOTP_SKEW_STEPS = 1;

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BASE32_LOOKUP = new Map<string, number>(
  Array.from(BASE32_ALPHABET).map((char, index) => [char, index]),
);
const DEFAULT_ISSUER = 'Eethal Trust';
const TOTP_CODE_PATTERN = new RegExp(`^\\d{${TOTP_DIGITS}}$`);

export class TotpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TotpError';
    Object.setPrototypeOf(this, TotpError.prototype);
  }
}

/**
 * Encodes raw bytes into an unpadded RFC 4648 Base32 string.
 */
export function encodeBase32(bytes: Uint8Array): string {
  if (bytes.length === 0) {
    return '';
  }

  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 0x1f] ?? '';
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 0x1f] ?? '';
  }

  return output;
}

/**
 * Decodes an RFC 4648 Base32 string (ignoring spaces/dashes and optional trailing `=`).
 */
export function decodeBase32(secret: string): Buffer {
  if (typeof secret !== 'string') {
    throw new TotpError('TOTP secret must be a string');
  }

  const normalized = secret.replace(/[\s-]+/g, '').toUpperCase();
  if (!normalized) {
    throw new TotpError('TOTP secret must not be empty');
  }

  const match = /^([A-Z2-7]+)(=*)$/.exec(normalized);
  if (!match) {
    throw new TotpError('Invalid Base32 character in TOTP secret');
  }

  const payload = match[1] ?? '';
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;

  for (const char of payload) {
    const sextet = BASE32_LOOKUP.get(char);
    if (sextet === undefined) {
      throw new TotpError('Invalid Base32 character in TOTP secret');
    }

    value = (value << 5) | sextet;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  if (bytes.length === 0) {
    throw new TotpError('TOTP secret decodes to empty key material');
  }

  return Buffer.from(bytes);
}

/**
 * Generates a cryptographically random RFC 4648 Base32 TOTP secret.
 */
export function generateTotpSecret(byteLength = 20): string {
  if (!Number.isInteger(byteLength) || byteLength <= 0) {
    throw new TotpError('TOTP secret byteLength must be a positive integer');
  }

  return encodeBase32(randomBytes(byteLength));
}

function computeTotpForCounter(key: Buffer, counter: number): string {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter), 0);

  const hmac = createHmac('sha1', key).update(counterBuffer).digest();
  const lastByte = hmac.at(-1) ?? 0;
  const offset = lastByte & 0x0f;
  const binaryCode = hmac.readUInt32BE(offset) & 0x7fffffff;
  const otp = binaryCode % 10 ** TOTP_DIGITS;

  return otp.toString().padStart(TOTP_DIGITS, '0');
}

function assertValidTimeAndPeriod(timeMs: number, periodSeconds: number): void {
  if (!Number.isFinite(timeMs) || timeMs < 0) {
    throw new TotpError('timeMs must be a non-negative finite number');
  }
  if (!Number.isFinite(periodSeconds) || periodSeconds <= 0) {
    throw new TotpError('periodSeconds must be a positive finite number');
  }
}

/**
 * Generates a zero-padded 6-digit RFC 6238 HMAC-SHA1 TOTP code.
 */
export function generateTotpCode(
  secret: string,
  timeMs = Date.now(),
  periodSeconds = TOTP_PERIOD_SECONDS,
): string {
  assertValidTimeAndPeriod(timeMs, periodSeconds);
  const key = decodeBase32(secret);
  const counter = Math.floor(timeMs / 1000 / periodSeconds);

  return computeTotpForCounter(key, counter);
}

export interface VerifyTotpOptions {
  timeMs?: number;
  skewSteps?: number;
  periodSeconds?: number;
}

/**
 * Verifies a 6-digit TOTP code across `[-skewSteps..+skewSteps]` using constant-time comparison.
 */
export function verifyTotpCode(
  secret: string,
  code: string,
  options: VerifyTotpOptions = {},
): boolean {
  const timeMs = options.timeMs ?? Date.now();
  const skewSteps = options.skewSteps ?? DEFAULT_TOTP_SKEW_STEPS;
  const periodSeconds = options.periodSeconds ?? TOTP_PERIOD_SECONDS;

  assertValidTimeAndPeriod(timeMs, periodSeconds);
  if (!Number.isInteger(skewSteps) || skewSteps < 0) {
    throw new TotpError('skewSteps must be a non-negative integer');
  }

  const key = decodeBase32(secret);

  if (typeof code !== 'string') {
    return false;
  }

  const normalizedCode = code.trim();
  if (!TOTP_CODE_PATTERN.test(normalizedCode)) {
    return false;
  }

  const providedBuffer = Buffer.from(normalizedCode, 'utf8');
  const baseCounter = Math.floor(timeMs / 1000 / periodSeconds);
  let matched = 0;

  for (let offset = -skewSteps; offset <= skewSteps; offset += 1) {
    const candidateCounter = baseCounter + offset;
    if (candidateCounter < 0) {
      continue;
    }

    const candidateCode = computeTotpForCounter(key, candidateCounter);
    const candidateBuffer = Buffer.from(candidateCode, 'utf8');
    if (timingSafeEqual(providedBuffer, candidateBuffer)) {
      matched = 1;
    }
  }

  return matched === 1;
}

export interface OtpAuthUriParams {
  secret: string;
  accountName: string;
  issuer?: string;
}

/**
 * Builds an `otpauth://totp/...` provisioning URI for authenticator enrollment.
 */
export function buildOtpAuthUri(params: OtpAuthUriParams): string {
  // Validate key material before embedding into the provisioning URI.
  decodeBase32(params.secret);
  const normalizedSecret = params.secret.replace(/[\s=-]+/g, '').toUpperCase();

  const accountName = params.accountName.trim();
  if (!accountName) {
    throw new TotpError('accountName must not be empty');
  }

  const issuer = (params.issuer ?? DEFAULT_ISSUER).trim();
  const label = issuer
    ? `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`
    : encodeURIComponent(accountName);

  const query = new URLSearchParams({
    secret: normalizedSecret,
  });

  if (issuer) {
    query.set('issuer', issuer);
  }

  query.set('algorithm', 'SHA1');
  query.set('digits', String(TOTP_DIGITS));
  query.set('period', String(TOTP_PERIOD_SECONDS));

  return `otpauth://totp/${label}?${query.toString()}`;
}

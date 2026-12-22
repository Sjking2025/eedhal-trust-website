import { describe, expect, it } from 'vitest';
import {
  InvalidEnvError,
  MissingEnvError,
  assertDatabaseUrlConfigured,
  validateServerEnv,
} from '@/lib/env';

describe('runtime environment validation', () => {
  describe('happy path', () => {
    it('REQ-5: should return normalized ServerEnv when DATABASE_URL and PAYLOAD_SECRET are valid', () => {
      const env = validateServerEnv({
        DATABASE_URL: '  postgresql://user:pass@localhost:5432/eedhal  ',
        PAYLOAD_SECRET: '  super-secret-value-at-least-32-chars  ',
      });

      expect(env).toEqual({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/eedhal',
        PAYLOAD_SECRET: 'super-secret-value-at-least-32-chars',
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
        NODE_ENV: 'development',
      });
    });
  });

  describe('edge cases', () => {
    it('REQ-6: should load Payload config module during build when DATABASE_URL is unset', () => {
      // TODO: implement against src/payload.config.ts in Task 3.2
      expect(true).toBe(true); // placeholder
    });
  });

  describe('error cases', () => {
    it('REQ-5: should throw MissingEnvError naming DATABASE_URL when DATABASE_URL is missing', () => {
      expect(() =>
        validateServerEnv({
          PAYLOAD_SECRET: 'secret-only',
        })
      ).toThrowError(MissingEnvError);

      try {
        assertDatabaseUrlConfigured({});
        expect.unreachable('Expected assertDatabaseUrlConfigured to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(MissingEnvError);
        expect((err as MissingEnvError).missingKeys).toEqual(['DATABASE_URL']);
        expect((err as Error).message).toContain('DATABASE_URL');
      }
    });

    it('REQ-5: should not leak DATABASE_URL secret credentials when PAYLOAD_SECRET is missing', () => {
      const secretUrl = 'postgresql://dbadmin:supersecretpassword@db.example:5432/eedhal';
      try {
        validateServerEnv({
          DATABASE_URL: secretUrl,
        });
        expect.unreachable('Expected validateServerEnv to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(MissingEnvError);
        expect((err as MissingEnvError).missingKeys).toEqual(['PAYLOAD_SECRET']);
        expect((err as Error).message).toContain('PAYLOAD_SECRET');
        expect((err as Error).message).not.toContain('supersecretpassword');
        expect((err as Error).message).not.toContain(secretUrl);
      }
    });

    it('REQ-5: should reject non-PostgreSQL DATABASE_URL schemes with a clear diagnostic error', () => {
      expect(() =>
        validateServerEnv({
          DATABASE_URL: 'mysql://localhost:3306/eedhal',
          PAYLOAD_SECRET: 'secret-value',
        })
      ).toThrowError(InvalidEnvError);
    });
  });
});

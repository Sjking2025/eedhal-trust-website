import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const rootDir = process.cwd();

describe('workspace configuration and hygiene', () => {
  describe('happy path', () => {
    it('REQ-1: should expose build, lint, test, and typecheck scripts with pinned Next.js and Payload versions', () => {
      const pkgRaw = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8');
      const pkg = JSON.parse(pkgRaw) as {
        scripts: Record<string, string>;
        dependencies: Record<string, string>;
      };

      expect(pkg.scripts.build).toBe('next build');
      expect(pkg.scripts.lint).toBe('eslint .');
      expect(pkg.scripts.test).toBe('vitest run');
      expect(pkg.scripts.typecheck).toBe('tsc --noEmit');
      expect(pkg.dependencies.next).toBe('16.5.3');
      expect(pkg.dependencies.payload).toBe('3.97.0');
      expect(pkg.dependencies['@payloadcms/next']).toBe('3.97.0');
      expect(pkg.dependencies['@payloadcms/db-postgres']).toBe('3.97.0');
    });

    it('REQ-2: should enforce strict TypeScript compiler options and path aliases in tsconfig.json', () => {
      const tsconfigRaw = fs.readFileSync(path.join(rootDir, 'tsconfig.json'), 'utf8');
      const tsconfig = JSON.parse(tsconfigRaw) as {
        compilerOptions: {
          strict: boolean;
          noUncheckedIndexedAccess: boolean;
          noImplicitOverride: boolean;
          noEmit: boolean;
          paths: Record<string, string[]>;
        };
      };

      expect(tsconfig.compilerOptions.strict).toBe(true);
      expect(tsconfig.compilerOptions.noUncheckedIndexedAccess).toBe(true);
      expect(tsconfig.compilerOptions.noImplicitOverride).toBe(true);
      expect(tsconfig.compilerOptions.noEmit).toBe(true);
      expect(tsconfig.compilerOptions.paths['@/*']).toEqual(['./src/*']);
      expect(tsconfig.compilerOptions.paths['@payload-config']).toEqual([
        './src/payload.config.ts',
      ]);
    });
  });

  describe('edge cases', () => {
    it('REQ-5: should document DATABASE_URL, PAYLOAD_SECRET, NEXT_PUBLIC_SITE_URL, and NODE_ENV in .env.example', () => {
      const envExample = fs.readFileSync(path.join(rootDir, '.env.example'), 'utf8');
      expect(envExample).toContain('DATABASE_URL=');
      expect(envExample).toContain('PAYLOAD_SECRET=');
      expect(envExample).toContain('NEXT_PUBLIC_SITE_URL=');
      expect(envExample).toContain('NODE_ENV=');
      expect(envExample).toContain('replace-with-a-long-random-secret');
    });

    it('REQ-7: should preserve assets/ at root and archive prototype files under legacy/', () => {
      expect(fs.existsSync(path.join(rootDir, 'assets', 'images', 'hero-temple.jpg'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'legacy', 'server.js'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'legacy', 'index.html'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'legacy', 'data', 'store.json'))).toBe(true);
    });

    it('REQ-8: should ignore .env, .env.*.local, .next/, node_modules/, and coverage/ in .gitignore', () => {
      const gitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
      for (const pattern of ['.env', '.env.*.local', '.next/', 'node_modules/', 'coverage/']) {
        expect(gitignore).toContain(pattern);
      }
      expect(fs.existsSync(path.join(rootDir, '.env'))).toBe(false);
    });
  });
});

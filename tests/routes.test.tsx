import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HomePage from '@/app/(frontend)/page';
import { GET as getHealth } from '@/app/api/health/route';

describe('App Router and Payload CMS routes', () => {
  describe('happy path', () => {
    it('REQ-3: should wire Payload CMS v3 config and native App Router handlers', async () => {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const payloadConfigMod = await import('@payload-config');
      const resolvedConfig = await payloadConfigMod.default;
      const restRoute = await import('@/app/(payload)/api/[...slug]/route');
      const graphqlRoute = await import('@/app/(payload)/api/graphql/route');
      const playgroundRoute = await import('@/app/(payload)/api/graphql-playground/route');

      expect(resolvedConfig.collections.some((c) => c.slug === 'users')).toBe(true);
      expect(typeof restRoute.GET).toBe('function');
      expect(typeof restRoute.POST).toBe('function');
      expect(typeof restRoute.PATCH).toBe('function');
      expect(typeof restRoute.DELETE).toBe('function');
      expect(typeof graphqlRoute.POST).toBe('function');
      expect(typeof playgroundRoute.GET).toBe('function');

      const adminPagePath = path.join(
        process.cwd(),
        'src',
        'app',
        '(payload)',
        'admin',
        '[[...segments]]',
        'page.tsx'
      );
      const adminPageSrc = fs.readFileSync(adminPagePath, 'utf8');
      expect(adminPageSrc).toContain('RootPage');
      expect(adminPageSrc).toContain('generatePageMetadata');
    });

    it('REQ-4: should return HTTP 200 JSON from GET /api/health', async () => {
      const response = getHealth();
      expect(response.status).toBe(200);

      const payload = (await response.json()) as {
        ok: boolean;
        service: string;
        timestamp: string;
      };
      expect(payload.ok).toBe(true);
      expect(payload.service).toBe('eedhal-trust');
      expect(typeof payload.timestamp).toBe('string');
      expect(Number.isNaN(Date.parse(payload.timestamp))).toBe(false);
    });

    it('REQ-4: should server-render public homepage HTML without client-side JavaScript', async () => {
      const element = await HomePage();
      const html = renderToStaticMarkup(element);

      expect(html).toContain('Eedhal Trust');
      expect(html).toContain('Sidhalamadaindha Kovilgal Meetka');
      expect(html).toContain('href="/admin"');
      expect(html).toContain('href="/api/health"');
      expect(html).not.toContain('<script');
    });
  });
});

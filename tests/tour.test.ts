import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PayloadRequest } from 'payload';
import { describe, expect, it } from 'vitest';
import HomePage from '@/app/(frontend)/page';
import VisitStopPage, {
  generateMetadata as generateVisitStopMetadata,
} from '@/app/(frontend)/visit/[stop]/page';
import {
  TourStops,
  validateTourStopBeforeValidate,
} from '@/collections/TourStops';
import { GateClip } from '@/components/tour/GateClip';
import { VisitMapNav } from '@/components/tour/VisitMapNav';
import {
  getPublishedTourStopBySlug,
  getPublishedTourStops,
} from '@/tour/tourRepository';
import {
  DEFAULT_TOUR_STOPS,
  normalizePublishedTourStops,
} from '@/tour/tourStopsData';
import { SCENE_PRODUCTION_RECORDS } from '@/tour/sceneMotionRegistry';
import { CANONICAL_STOP_SLUGS, MAX_GATE_CLIP_SECONDS } from '@/tour/tourTypes';

function mockPayloadRequest(
  user?: {
    id: string;
    role: 'Administrator' | 'Accounts' | 'Content' | 'Enquiries' | 'Auditor';
    isActive?: boolean;
  },
): PayloadRequest {
  return { user } as unknown as PayloadRequest;
}

describe('8-stop guided tour, Visit Map, and /visit/{stop}', () => {
  describe('happy path', () => {
    it('GT-01 (REQ-1): should expose all 8 canonical stops in order with Place before claim fields', async () => {
      const stops = await getPublishedTourStops();

      expect(stops).toHaveLength(8);
      expect(stops.map((s) => s.slug)).toEqual([...CANONICAL_STOP_SLUGS]);

      stops.forEach((stop, index) => {
        expect(stop.stopNumber).toBe(index + 1);
        expect(stop.totalStops).toBe(8);
        expect(stop.locationLabel.trim().length).toBeGreaterThan(0);
        expect(stop.activitySummary.trim().length).toBeGreaterThan(0);
        expect(stop.costContext.trim().length).toBeGreaterThan(0);
        expect(stop.fallbackStillUrl.trim().length).toBeGreaterThan(0);
        expect(stop.fallbackStillAlt.trim().length).toBeGreaterThan(0);
      });
    });

    it('GT-02 (REQ-1, REQ-4): should SSR homepage with all 8 stops, persistent header, Visit Map, and #accounts-room deep link', async () => {
      const element = await HomePage();
      const html = renderToStaticMarkup(element);

      expect(html).toContain('Visit Map (8 published stops)');
      expect(html).toContain('href="tel:+919800000000"');
      expect(html).toContain('href="/give"');
      expect(html).toContain('href="#accounts-room"');
      expect(html).toContain('href="/visit/courtyard"');
      expect(html).toContain('EEDHAL ARAKKATTALAI');
      expect(html).toContain('01 / THE BEGINNING');
      expect(html).toContain('Every life has a story.');
      expect(html).toContain('This is Eedhal Arakkattalai.');
      expect(html).toContain('Our actions speak.');
      expect(html).toContain('Together, we make a difference.');
      expect(html).toContain('The next chapter needs you.');
      expect(html).toContain('08 / CLOSING &amp; FOOTER');
      expect(html).toContain('Kindness continues with you.');
      expect(html).toContain('storyboard-sticky-stage');
      expect(html).toContain('scene-02-connector');
      expect(html).toContain('impact-stats-grid');
      expect(html).toContain('emc-dot-grid');
      expect(html).toContain('emc-mark');
      expect(html).toContain('btn-split');

      expect(Object.keys(SCENE_PRODUCTION_RECORDS)).toEqual([
        ...CANONICAL_STOP_SLUGS,
      ]);

      for (const slug of CANONICAL_STOP_SLUGS) {
        expect(html).toContain(`id="${slug}"`);
      }
      expect(html).toContain('The gate');
      expect(html).toContain('The front desk');
    });

    it('GT-03 (REQ-3): should render /visit/courtyard with Visit Map and sequential prev/next links', async () => {
      const metadata = await generateVisitStopMetadata({
        params: Promise.resolve({ stop: 'courtyard' }),
      });
      expect(metadata.title).toContain('The courtyard');
      expect(metadata.title).toContain('Stop 2 of 8');

      const pageElement = await VisitStopPage({
        params: Promise.resolve({ stop: 'courtyard' }),
      });
      const html = renderToStaticMarkup(pageElement);

      expect(html).toContain('The courtyard');
      expect(html).toContain('Stop 2 of 8');
      expect(html).toContain('href="/visit/the-gate"');
      expect(html).toContain('href="/visit/work-rooms"');
      expect(html).toContain('href="/#courtyard"');
      expect(html).toContain('aria-current="page"');
    });

    it('GT-04 (REQ-6): should resolve all default fallbackStillUrl assets inside public/assets/images/', () => {
      for (const stop of DEFAULT_TOUR_STOPS) {
        const relativePath = stop.fallbackStillUrl.replace(/^\/+/, '');
        const absolutePath = path.join(process.cwd(), 'public', relativePath);
        expect(fs.existsSync(absolutePath)).toBe(true);
      }
    });
  });

  describe('edge cases & progressive enhancement', () => {
    it('GT-05 (REQ-2): should omit unpublished or media-less stops, renumber 1..N, and re-link prev/next cleanly', async () => {
      const modifiedStops = DEFAULT_TOUR_STOPS.map((stop) => {
        if (stop.slug === 'courtyard') {
          return { ...stop, published: false };
        }
        if (stop.slug === 'the-corridor') {
          return { ...stop, fallbackStillUrl: '   ' };
        }
        return stop;
      });

      const published = normalizePublishedTourStops(modifiedStops);
      expect(published).toHaveLength(6);
      expect(published.some((s) => s.slug === 'courtyard')).toBe(false);
      expect(published.some((s) => s.slug === 'the-corridor')).toBe(false);

      const gate = published[0]!;
      const workRooms = published[1]!;
      const thePeople = published[2]!;
      const accountsRoom = published[3]!;

      expect(gate.stopNumber).toBe(1);
      expect(gate.totalStops).toBe(6);
      expect(gate.nextStop).toEqual({
        slug: 'work-rooms',
        title: 'The work rooms',
        stopNumber: 2,
      });
      expect(workRooms.prevStop).toEqual({
        slug: 'the-gate',
        title: 'The gate',
        stopNumber: 1,
      });
      expect(thePeople.nextStop?.slug).toBe('accounts-room');
      expect(accountsRoom.prevStop?.slug).toBe('the-people');
      expect(accountsRoom.stopNumber).toBe(4);

      const visitMapHtml = renderToStaticMarkup(
        createElement(VisitMapNav, { stops: published, isHomepage: true }),
      );
      expect(visitMapHtml).toContain('Visit Map (6 published stops)');
      expect(visitMapHtml).not.toContain('courtyard');
      expect(visitMapHtml).not.toContain('the-corridor');

      const cmsLoaded = await getPublishedTourStops({
        loadFromCms: async () => modifiedStops,
      });
      expect(cmsLoaded).toHaveLength(6);

      const unpublishedLookup = await getPublishedTourStopBySlug('courtyard', {
        rawStops: modifiedStops,
      });
      expect(unpublishedLookup).toBeNull();
    });

    it('GT-06 (REQ-1, NFR-1): should render full stop HTML and fallback still imgs cleanly with zero script dependencies', async () => {
      const html = renderToStaticMarkup(await HomePage());

      expect(html).not.toContain('<script');
      expect(html).toContain('<details open=""');
      for (const stop of DEFAULT_TOUR_STOPS) {
        expect(html).toContain(stop.fallbackStillUrl);
        expect(html).toContain(stop.body);
      }
    });

    it('GT-07 (REQ-5): should keep Gate clip muted <= 8s and restrict CSS transitions <= 400ms with reduced-motion media rule', () => {
      const gateHtml = renderToStaticMarkup(
        createElement(GateClip, {
          fallbackStillUrl: '/assets/images/hero-temple.jpg',
          fallbackStillAlt: 'Village shrine gate',
          videoClipUrl: '/assets/clips/the-gate.mp4',
          videoDurationSeconds: 6,
        }),
      );

      expect(gateHtml).toContain('<video');
      expect(gateHtml).toContain('muted=""');
      expect(gateHtml).toContain('playsInline=""');
      expect(gateHtml).toContain(`data-max-duration-seconds="${MAX_GATE_CLIP_SECONDS}"`);
      expect(gateHtml).toContain('<noscript>');
      expect(gateHtml).toContain('/assets/images/hero-temple.jpg');

      const cappedStops = normalizePublishedTourStops([
        {
          ...DEFAULT_TOUR_STOPS[0]!,
          videoClipUrl: '/assets/clips/too-long.mp4',
          videoDurationSeconds: 12,
        },
      ]);
      expect(cappedStops[0]?.videoClipUrl).toBeNull();

      const cssPath = path.join(
        process.cwd(),
        'src',
        'app',
        '(frontend)',
        'globals.css',
      );
      const css = fs.readFileSync(cssPath, 'utf8');
      expect(css).toContain('@media (prefers-reduced-motion: reduce)');
      expect(css).toContain('--emc-p-teal-900: #022d2c');
      expect(css).toContain('--emc-p-mint-500: #00fa91');

      const transitionMatches = [...css.matchAll(/transition:\s*([^;]+);/g)];
      expect(transitionMatches.length).toBeGreaterThan(0);
      for (const match of transitionMatches) {
        const value = match[1] ?? '';
        for (const propDuration of value.matchAll(/([\w-]+)\s+(\d+)ms/g)) {
          const prop = propDuration[1];
          const durationMs = Number(propDuration[2]);
          expect(['opacity', 'transform']).toContain(prop);
          expect(durationMs).toBeLessThanOrEqual(400);
        }
      }
    });
  });

  describe('error cases & CMS validation', () => {
    it('GT-08 (REQ-3): should call notFound() (404) when requesting /visit/unpublished-stop', async () => {
      const missingMeta = await generateVisitStopMetadata({
        params: Promise.resolve({ stop: 'unpublished-stop' }),
      });
      expect(missingMeta.title).toContain('Not Found');

      await expect(
        VisitStopPage({
          params: Promise.resolve({ stop: 'unpublished-stop' }),
        }),
      ).rejects.toThrow();
    });

    it('GT-09 (REQ-2, REQ-5): should enforce tour_stops RBAC and reject videoDurationSeconds > 8 in TourStops collection', async () => {
      const publicRead = await TourStops.access?.read?.({
        req: mockPayloadRequest(undefined),
      });
      expect(publicRead).toEqual({ published: { equals: true } });

      const contentCanCreate = await TourStops.access?.create?.({
        req: mockPayloadRequest({ id: 'u-content', role: 'Content', isActive: true }),
      });
      expect(contentCanCreate).toBe(true);

      const accountsCanCreate = await TourStops.access?.create?.({
        req: mockPayloadRequest({ id: 'u-acc', role: 'Accounts', isActive: true }),
      });
      expect(accountsCanCreate).toBe(false);

      const auditorCanRead = await TourStops.access?.read?.({
        req: mockPayloadRequest({ id: 'u-aud', role: 'Auditor', isActive: true }),
      });
      expect(auditorCanRead).toBe(true);

      const auditorCanUpdate = await TourStops.access?.update?.({
        req: mockPayloadRequest({ id: 'u-aud', role: 'Auditor', isActive: true }),
      });
      expect(auditorCanUpdate).toBe(false);

      expect(() =>
        validateTourStopBeforeValidate({
          data: { videoDurationSeconds: 9 },
          operation: 'create',
          req: mockPayloadRequest(),
          collection: TourStops,
          context: {},
        } as never),
      ).toThrow(/8 seconds/i);

      const validData = validateTourStopBeforeValidate({
        data: { videoDurationSeconds: 8 },
        operation: 'create',
        req: mockPayloadRequest(),
        collection: TourStops,
        context: {},
      } as never);
      expect(validData).toEqual({ videoDurationSeconds: 8 });
    });

    it('GT-10 (REQ-2): should register tour-stops collection in Payload config', async () => {
      const mod = await import('@payload-config');
      const resolved = await mod.default;
      expect(resolved.collections.some((c) => c.slug === 'tour-stops')).toBe(true);
    });
  });
});

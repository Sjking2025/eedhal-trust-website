import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HomePage from '@/app/(frontend)/page';
import { HurrySummarySection } from '@/components/tour/HurrySummarySection';
import { MobileTourBottomBar } from '@/components/tour/MobileTourBottomBar';
import {
  formatPaiseToCurrencyDisplay,
  getHurrySummaryData,
} from '@/tour/hurrySummaryService';
import {
  resolveMobileBarStop,
  shouldHideMobileBar,
} from '@/tour/mobileBarState';
import {
  clearTourResumeState,
  formatResumePromptLabel,
  readTourResumeState,
  saveTourResumeState,
  TOUR_RESUME_STORAGE_KEY,
  TOUR_RESUME_TTL_DAYS,
  TOUR_RESUME_TTL_MS,
} from '@/tour/tourResumeStorage';
import {
  DEFAULT_TOUR_STOPS,
  normalizePublishedTourStops,
} from '@/tour/tourStopsData';

function createMemoryStorage(initial?: Record<string, string>) {
  const store = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    store,
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

describe('Mobile bottom bar, hurry summary, and 30-day resume state', () => {
  const publishedStops = normalizePublishedTourStops(DEFAULT_TOUR_STOPS);

  describe('happy path', () => {
    it('HM-01 (REQ-3): should save Stop 3 state and return valid resume banner data within 30 days', () => {
      const storage = createMemoryStorage();
      const t0 = 1_766_400_000_000;
      const stop3 = publishedStops[2]!;

      const saved = saveTourResumeState(stop3, { storage, nowMs: t0 });
      expect(saved).toEqual({
        slug: 'work-rooms',
        title: 'The work rooms',
        stopNumber: 3,
        savedAtMs: t0,
      });

      const reloadedWithinWindow = readTourResumeState(publishedStops, {
        storage,
        nowMs: t0 + 10 * 24 * 60 * 60 * 1000,
      });
      expect(reloadedWithinWindow?.slug).toBe('work-rooms');
      expect(formatResumePromptLabel(reloadedWithinWindow!.title)).toBe(
        'Continue from the work rooms',
      );

      clearTourResumeState({ storage });
      expect(storage.getItem(TOUR_RESUME_STORAGE_KEY)).toBeNull();
    });

    it('HM-02 (REQ-2): should load and render I am in a hurry summary with registrations, latest ledger entry, and Give CTA', async () => {
      expect(formatPaiseToCurrencyDisplay(350_000n, 'INR')).toBe('₹3,500');

      const summary = await getHurrySummaryData({
        loadLatestLedgerEntry: async () => ({
          journalId: 'j-101',
          referenceType: 'DONATION_RECEIPT',
          narration: 'Daily Annadhanam sponsorship — 100 meals',
          amountFormatted: '₹3,500',
          currency: 'INR',
          fundDomain: 'DOMESTIC',
          postedAt: '2026-12-22T09:00:00.000Z',
        }),
      });

      const sectionHtml = renderToStaticMarkup(
        createElement(HurrySummarySection, { summary }),
      );
      expect(sectionHtml).toContain('id="hurry-summary"');
      expect(sectionHtml).toContain('12A &amp; 80G');
      expect(sectionHtml).toContain('₹3,500 (DOMESTIC)');
      expect(sectionHtml).toContain('Daily Annadhanam sponsorship — 100 meals');
      expect(sectionHtml).toContain('href="/give"');

      const homeHtml = renderToStaticMarkup(await HomePage());
      expect(homeHtml).toContain('I am in a hurry');
      expect(homeHtml).toContain('href="#hurry-summary"');
      expect(homeHtml).toContain('id="hurry-summary"');
    });

    it('HM-03 (REQ-1): should render mobile bottom bar with Previous, current stop name, Next, and Give >= 44px', () => {
      const ctx = resolveMobileBarStop(publishedStops, 'work-rooms');
      expect(ctx?.prev?.slug).toBe('courtyard');
      expect(ctx?.current.stopNumber).toBe(3);
      expect(ctx?.next?.slug).toBe('the-people');

      const barHtml = renderToStaticMarkup(
        createElement(MobileTourBottomBar, {
          stops: publishedStops,
          activeSlug: 'work-rooms',
          isHomepage: true,
        }),
      );
      expect(barHtml).toContain('href="#courtyard"');
      expect(barHtml).toContain('The work rooms');
      expect(barHtml).toContain('Stop 3/8');
      expect(barHtml).toContain('href="#the-people"');
      expect(barHtml).toContain('href="/give"');

      const cssPath = path.join(
        process.cwd(),
        'src',
        'app',
        '(frontend)',
        'globals.css',
      );
      const css = fs.readFileSync(cssPath, 'utf8');
      expect(css).toContain('.mobile-bar-btn');
      expect(css).toContain('min-height: 44px');
      expect(css).toContain('min-width: 44px');
      expect(css).toMatch(/@media \(max-width: 768px\)[\s\S]*\.mobile-tour-bar[\s\S]*display:\s*grid/);
    });
  });

  describe('edge cases', () => {
    it('HM-04 (REQ-3): should ignore and purge expired (> 30 days) resume timestamps', () => {
      expect(TOUR_RESUME_TTL_DAYS).toBe(30);
      const t0 = 1_766_400_000_000;
      const storage = createMemoryStorage();
      saveTourResumeState(publishedStops[2]!, { storage, nowMs: t0 });

      const justInside = readTourResumeState(publishedStops, {
        storage,
        nowMs: t0 + TOUR_RESUME_TTL_MS - 1_000,
      });
      expect(justInside).not.toBeNull();

      const expired = readTourResumeState(publishedStops, {
        storage,
        nowMs: t0 + TOUR_RESUME_TTL_MS + 1_000,
      });
      expect(expired).toBeNull();
      expect(storage.getItem(TOUR_RESUME_STORAGE_KEY)).toBeNull();
    });

    it('HM-05 (REQ-1): should hide mobile bottom bar automatically on /give routes or open input keyboard', () => {
      expect(shouldHideMobileBar({ pathname: '/give', keyboardOpen: false })).toBe(true);
      expect(shouldHideMobileBar({ pathname: '/give/bank-upi', keyboardOpen: false })).toBe(true);
      expect(shouldHideMobileBar({ pathname: '/', keyboardOpen: true })).toBe(true);
      expect(shouldHideMobileBar({ pathname: '/visit/courtyard', keyboardOpen: false })).toBe(false);
    });

    it('HM-06 (REQ-3): should discard resume state referencing an unpublished tour stop', () => {
      const storage = createMemoryStorage();
      const t0 = 1_766_400_000_000;
      saveTourResumeState(publishedStops[1]!, { storage, nowMs: t0 }); // courtyard

      const filteredStops = normalizePublishedTourStops(
        DEFAULT_TOUR_STOPS.map((stop) =>
          stop.slug === 'courtyard' ? { ...stop, published: false } : stop,
        ),
      );

      const loaded = readTourResumeState(filteredStops, {
        storage,
        nowMs: t0 + 5_000,
      });
      expect(loaded).toBeNull();
      expect(storage.getItem(TOUR_RESUME_STORAGE_KEY)).toBeNull();
    });
  });

  describe('error cases', () => {
    it('HM-07 (REQ-3): should recover and clear corrupted localStorage JSON without throwing', () => {
      const corruptCases = [
        '{broken json',
        '[]',
        JSON.stringify({ slug: 123, savedAtMs: 'oops', stopNumber: 2 }),
        JSON.stringify({ slug: 'the-gate', savedAtMs: -1, stopNumber: 1 }),
      ];

      for (const badRaw of corruptCases) {
        const storage = createMemoryStorage({
          [TOUR_RESUME_STORAGE_KEY]: badRaw,
        });
        const result = readTourResumeState(publishedStops, { storage });
        expect(result).toBeNull();
        expect(storage.getItem(TOUR_RESUME_STORAGE_KEY)).toBeNull();
      }
    });

    it('HM-08 (REQ-2): should fall back cleanly when ledger database query is unavailable or fails', async () => {
      const summary = await getHurrySummaryData({
        loadLatestLedgerEntry: async () => {
          throw new Error('ECONNREFUSED postgres://localhost:5432/eedhal');
        },
      });

      expect(summary.latestLedgerEntry).toBeNull();
      expect(summary.registrations.length).toBeGreaterThan(0);

      const html = renderToStaticMarkup(
        createElement(HurrySummarySection, { summary }),
      );
      expect(html).toContain('Double-Entry Ledger Active');
      expect(html).not.toContain('ECONNREFUSED');
    });
  });
});

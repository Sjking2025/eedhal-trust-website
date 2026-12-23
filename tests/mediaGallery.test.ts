import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PayloadRequest } from 'payload';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { StaffSessionContext } from '@/auth';
import GalleryAlbumPage from '@/app/(frontend)/gallery/[album]/page';
import GalleryPage from '@/app/(frontend)/gallery/page';
import VideosPage from '@/app/(frontend)/videos/page';
import { MediaAlbums } from '@/collections/MediaAlbums';
import {
  MediaItems,
  purgeWithdrawnMediaAfterChange,
  validateMediaItemBeforeValidate,
} from '@/collections/MediaItems';
import { PrivacyVideoCard } from '@/components/gallery/PrivacyVideoCard';
import type { LedgerExecutor, LedgerQueryClient } from '@/db/ledgerService';
import { handleBulkUploadPost } from '@/media/bulkUploadHandlers';
import { BulkUploadManager } from '@/media/bulkUploadSession';
import { toPrivacyEnhancedYouTubeEmbedUrl } from '@/media/consentGuard';
import {
  DEFAULT_GALLERY_ALBUMS,
  DEFAULT_GALLERY_ITEMS,
  getPublishedGalleryData,
} from '@/media/galleryRepository';
import {
  computeFocalCropRegion,
  generateFocalPointDerivatives,
} from '@/media/imageTransformPipeline';
import {
  handleMediaItemsPatch,
  handleMediaItemsPost,
} from '@/media/mediaApiHandlers';
import {
  DERIVATIVE_FORMATS,
  DERIVATIVE_WIDTHS,
  MAX_BULK_PHOTOS,
  MAX_LOCAL_CLIP_BYTES,
  MAX_PHOTO_SIZE_BYTES,
} from '@/media/mediaTypes';

function makeStaffSession(role: StaffSessionContext['role']): StaffSessionContext {
  return {
    userId: `staff-${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@eedhaltrust.org`,
    role,
    isActive: true,
    mfaEnabled: true,
    mfaVerified: true,
    lastActivityAt: 1_766_400_000_000 - 30_000,
  };
}

function mockPayloadRequest(
  user?: {
    id: string;
    role: StaffSessionContext['role'];
    isActive?: boolean;
  },
  context?: Record<string, unknown>,
): PayloadRequest {
  return { user, context } as unknown as PayloadRequest;
}

describe('Consent-gated media galleries, AVIF/WebP pipeline, and 1-hour purge', () => {
  describe('happy path', () => {
    it('MG-01 (REQ-2): should generate 400/800/1200/2000 px AVIF and WebP derivatives using focal points with zero EXIF', async () => {
      const sourceBuffer = await sharp({
        create: {
          width: 2400,
          height: 1200,
          channels: 3,
          background: { r: 24, g: 82, b: 64 },
        },
      })
        .withExif({
          IFD0: {
            Make: 'TestCamera',
            Software: 'UnitTest',
          },
        })
        .jpeg()
        .toBuffer();

      const crop = computeFocalCropRegion(2400, 1200, 1, { x: 0.25, y: 0.5 });
      expect(crop).toEqual({ left: 0, top: 0, width: 1200, height: 1200 });

      const result = await generateFocalPointDerivatives(sourceBuffer, {
        focalPoint: { x: 0.25, y: 0.5 },
        targetAspectRatio: 4 / 3,
      });

      expect(result.originalHadExif).toBe(true);
      expect(result.derivatives).toHaveLength(
        DERIVATIVE_WIDTHS.length * DERIVATIVE_FORMATS.length,
      );

      for (const width of DERIVATIVE_WIDTHS) {
        for (const format of DERIVATIVE_FORMATS) {
          const variant = result.derivatives.find(
            (d) => d.width === width && d.format === format,
          );
          expect(variant).toBeDefined();
          expect(variant?.actualWidth).toBeLessThanOrEqual(width);
          expect(variant?.hasExif).toBe(false);
          expect(variant?.buffer.length).toBeGreaterThan(0);
        }
      }
    });

    it('MG-02 (REQ-5): should render /gallery, /gallery/{album}, and AccessibleLightbox with shareable ?photo link', async () => {
      const galleryHtml = renderToStaticMarkup(await GalleryPage({}));
      expect(galleryHtml).toContain('Moments that tell our story.');
      expect(galleryHtml).toContain('href="/gallery/temple-restoration"');
      expect(galleryHtml).toContain('href="/videos"');

      const albumHtml = renderToStaticMarkup(
        await GalleryAlbumPage({
          params: Promise.resolve({ album: 'temple-restoration' }),
          searchParams: Promise.resolve({ photo: 'photo-temple-mandapam' }),
        }),
      );
      expect(albumHtml).toContain('role="dialog"');
      expect(albumHtml).toContain('aria-modal="true"');
      expect(albumHtml).toContain('Close (Esc)');
      expect(albumHtml).toContain('Previous photo');
      expect(albumHtml).toContain('Next photo');
      expect(albumHtml).toContain('Copy share link');
      expect(albumHtml).toContain('?photo=photo-temple-mandapam');
    });

    it('MG-03 (REQ-3): should render tap-to-load youtube-nocookie.com video facades and captioned <= 3 MB local clips on /videos', async () => {
      expect(
        toPrivacyEnhancedYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ'),
      ).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');

      const videosHtml = renderToStaticMarkup(await VideosPage());
      expect(videosHtml).toContain('Some stories are better experienced.');
      expect(videosHtml).toContain('Play Documentary Clip');
      expect(videosHtml).toContain('Privacy-Enhanced YouTube (nocookie)');
      expect(videosHtml).toContain('Read video captions &amp; transcript');
      // Tap-to-load guarantee: zero external iframe rendered before explicit click
      expect(videosHtml).not.toContain('<iframe');

      const localClipHtml = renderToStaticMarkup(
        createElement(PrivacyVideoCard, {
          video: {
            ...DEFAULT_GALLERY_ITEMS[5]!,
            id: 'local-clip-1',
            videoSource: 'local',
            videoUrl: '/assets/clips/annadhanam.mp4',
            clipSizeBytes: 2 * 1024 * 1024,
            captionsText: '00:00 Morning prayers in the courtyard kitchen.',
          },
        }),
      );
      expect(localClipHtml).toContain('Captioned Local Clip &lt;= 3 MB');
      expect(localClipHtml).toContain('Play Documentary Clip');
    });

    it('MG-04 (REQ-4): should support bulk upload batches up to 100 consented photos', async () => {
      const manager = new BulkUploadManager();
      const manifest = Array.from({ length: MAX_BULK_PHOTOS }, (_, idx) => ({
        clientItemId: `photo-${idx + 1}`,
        filename: `temple-${idx + 1}.jpg`,
        sizeBytes: 1_500_000,
        altText: `Restored temple photo ${idx + 1}`,
        consentStatus: 'recorded' as const,
        published: true,
      }));

      const initRes = await handleBulkUploadPost(
        new Request('http://localhost:3000/api/media/bulk-upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'init',
            albumSlug: 'temple-restoration',
            items: manifest,
          }),
        }),
        {
          verifySession: async () => makeStaffSession('Content'),
          manager,
          nowMs: 1_766_400_000_000,
        },
      );
      expect(initRes.status).toBe(201);
      const initBody = (await initRes.json()) as {
        uploadId: string;
        total: number;
      };
      expect(initBody.total).toBe(100);

      for (const item of manifest) {
        await manager.processItem({
          uploadId: initBody.uploadId,
          clientItemId: item.clientItemId,
        });
      }

      const finalSnapshot = manager.getSnapshot(initBody.uploadId);
      expect(finalSnapshot.completed).toBe(true);
      expect(finalSnapshot.uploaded).toBe(100);
      expect(finalSnapshot.resumableItemIds).toEqual([]);

      expect(() =>
        manager.initSession({
          albumSlug: 'temple-restoration',
          items: [
            ...manifest,
            {
              clientItemId: 'photo-101',
              filename: 'extra.jpg',
              sizeBytes: 1000,
            },
          ],
        }),
      ).toThrow(/100 photos/);

      expect(() =>
        manager.initSession({
          albumSlug: 'temple-restoration',
          items: [
            {
              clientItemId: 'oversize',
              filename: 'huge.jpg',
              sizeBytes: MAX_PHOTO_SIZE_BYTES + 1,
            },
          ],
        }),
      ).toThrow(/25 MB/);
    });
  });

  describe('edge cases & resumption', () => {
    it('MG-05 (REQ-4): should resume interrupted 100-photo bulk upload mid-batch with zero lost or duplicated items', async () => {
      const manager = new BulkUploadManager();
      const processedCounts = new Map<string, number>();

      const manifest = Array.from({ length: 100 }, (_, idx) => ({
        clientItemId: `batch-item-${idx + 1}`,
        filename: `img-${idx + 1}.jpg`,
        sizeBytes: 500_000,
        altText: `Gallery photo ${idx + 1}`,
        consentStatus: 'recorded' as const,
      }));

      const session = manager.initSession({
        albumSlug: 'daily-annadhanam',
        items: manifest,
      });

      for (let i = 0; i < 46; i += 1) {
        await manager.processItem(
          { uploadId: session.uploadId, clientItemId: `batch-item-${i + 1}` },
          async (item) => {
            processedCounts.set(
              item.clientItemId,
              (processedCounts.get(item.clientItemId) ?? 0) + 1,
            );
          },
        );
      }

      // Simulate transient interruption on photo 47
      await expect(
        manager.processItem(
          { uploadId: session.uploadId, clientItemId: 'batch-item-47' },
          async () => {
            throw new Error('Simulated S3 connection reset mid-batch');
          },
        ),
      ).rejects.toThrow('Simulated S3 connection reset');

      const midSnapshot = manager.getSnapshot(session.uploadId);
      expect(midSnapshot.uploaded).toBe(46);
      expect(midSnapshot.failed).toBe(1);
      expect(midSnapshot.pending).toBe(53);
      expect(midSnapshot.resumableItemIds).toHaveLength(54);
      expect(midSnapshot.resumableItemIds[0]).toBe('batch-item-47');

      // Re-trying an already uploaded item skips idempotently
      const dupAttempt = await manager.processItem(
        { uploadId: session.uploadId, clientItemId: 'batch-item-1' },
        async (item) => {
          processedCounts.set(
            item.clientItemId,
            (processedCounts.get(item.clientItemId) ?? 0) + 1,
          );
        },
      );
      expect(dupAttempt.skippedAlreadyUploaded).toBe(true);
      expect(processedCounts.get('batch-item-1')).toBe(1);

      // Resume all remaining items seamlessly
      for (const pendingId of midSnapshot.resumableItemIds) {
        await manager.processItem(
          { uploadId: session.uploadId, clientItemId: pendingId },
          async (item) => {
            processedCounts.set(
              item.clientItemId,
              (processedCounts.get(item.clientItemId) ?? 0) + 1,
            );
          },
        );
      }

      const doneSnapshot = manager.getSnapshot(session.uploadId);
      expect(doneSnapshot.completed).toBe(true);
      expect(doneSnapshot.uploaded).toBe(100);
      expect(processedCounts.size).toBe(100);
      expect([...processedCounts.values()].every((count) => count === 1)).toBe(true);
    });

    it('MG-06 (REQ-1): should omit unconsented, unpublished, or alt-missing media items from public galleries', async () => {
      const base = DEFAULT_GALLERY_ITEMS[0]!;
      const mixedItems = [
        base,
        { ...base, id: 'unpublished', published: false },
        { ...base, id: 'pending-consent', consentStatus: 'pending' as const },
        { ...base, id: 'withdrawn-consent', consentStatus: 'withdrawn' as const },
        { ...base, id: 'missing-alt', altText: '   ' },
        {
          ...base,
          id: 'minor-without-ref',
          minorDepicted: true,
          consentRef: '',
        },
      ];

      const { photos } = await getPublishedGalleryData({
        albums: DEFAULT_GALLERY_ALBUMS,
        items: mixedItems,
      });
      expect(photos).toHaveLength(1);
      expect(photos[0]?.id).toBe(base.id);
    });
  });

  describe('error cases & 1-hour consent withdrawal purge', () => {
    it('MG-07 (REQ-1): should reject publishing without alt text, consentStatus=recorded, or minor consentRef with HTTP 422', async () => {
      expect(() =>
        validateMediaItemBeforeValidate({
          data: {
            mediaKind: 'photo',
            altText: '   ',
            consentStatus: 'recorded',
            published: true,
          },
          operation: 'create',
          req: mockPayloadRequest(),
          collection: MediaItems,
          context: {},
        } as never),
      ).toThrow(/altText/i);

      expect(() =>
        validateMediaItemBeforeValidate({
          data: {
            mediaKind: 'photo',
            altText: 'Temple stone pillar',
            consentStatus: 'pending',
            published: true,
          },
          operation: 'create',
          req: mockPayloadRequest(),
          collection: MediaItems,
          context: {},
        } as never),
      ).toThrow(/recorded/i);

      const apiResMissingAlt = await handleMediaItemsPost(
        new Request('http://localhost:3000/api/media/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaKind: 'photo',
            altText: '',
            consentStatus: 'recorded',
            published: true,
          }),
        }),
        {
          verifySession: async () => makeStaffSession('Content'),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(apiResMissingAlt.status).toBe(422);

      const apiResMinorNoRef = await handleMediaItemsPost(
        new Request('http://localhost:3000/api/media/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaKind: 'photo',
            altText: 'Students with school kits',
            consentStatus: 'recorded',
            minorDepicted: true,
            consentRef: '',
            published: true,
          }),
        }),
        {
          verifySession: async () => makeStaffSession('Content'),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(apiResMinorNoRef.status).toBe(422);
    });

    it('MG-08 (REQ-3): should reject local clips exceeding 3 MB or videos missing captions', async () => {
      const oversizeRes = await handleMediaItemsPost(
        new Request('http://localhost:3000/api/media/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaKind: 'video',
            altText: 'Annadhanam clip',
            consentStatus: 'recorded',
            videoSource: 'local',
            videoUrl: '/assets/clips/oversize.mp4',
            clipSizeBytes: MAX_LOCAL_CLIP_BYTES + 1,
            captionsText: '00:00 Morning service',
            published: true,
          }),
        }),
        {
          verifySession: async () => makeStaffSession('Content'),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(oversizeRes.status).toBe(422);

      const noCaptionsRes = await handleMediaItemsPost(
        new Request('http://localhost:3000/api/media/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaKind: 'video',
            altText: 'Annadhanam documentary',
            consentStatus: 'recorded',
            videoSource: 'youtube',
            videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
            captionsText: '',
            published: true,
          }),
        }),
        {
          verifySession: async () => makeStaffSession('Content'),
          nowMs: 1_766_400_000_000,
        },
      );
      expect(noCaptionsRes.status).toBe(422);
    });

    it('MG-09 (REQ-6): should unpublish, purge derivatives, invalidate routes, and schedule <= 60m job on consent withdrawal', async () => {
      const queries: Array<{ text: string; values?: readonly unknown[] }> = [];
      const mockExecutor: LedgerExecutor & LedgerQueryClient = {
        async query<R>(text: string, values?: readonly unknown[]) {
          queries.push({ text, values });
          return {
            rows: [{ id: `row-${queries.length}`, status: 'pending' }] as unknown as R[],
          };
        },
      };

      const purgedKeysRecorded: string[] = [];
      const invalidatedRoutesRecorded: string[] = [];
      let unpublishedId = '';

      const patchRes = await handleMediaItemsPatch(
        new Request('http://localhost:3000/api/media/items', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '203.0.113.88',
          },
          body: JSON.stringify({
            itemId: 'photo-education-corridor',
            albumSlug: 'community-education',
            consentStatus: 'withdrawn',
            derivativeKeys: [
              'gallery/community-education/edu-400.avif',
              'gallery/community-education/edu-800.webp',
            ],
            reason: 'Guardian requested removal',
          }),
        }),
        {
          verifySession: async () => makeStaffSession('Content'),
          nowMs: 1_766_400_000_000,
          purgeDeps: {
            unpublishItem: async (id) => {
              unpublishedId = id;
            },
            purgeObjectKeys: async (keys) => {
              purgedKeysRecorded.push(...keys);
              return keys;
            },
            revalidatePathFn: (path) => {
              invalidatedRoutesRecorded.push(path);
            },
            jobExecutor: mockExecutor,
            auditClient: mockExecutor,
          },
        },
      );

      expect(patchRes.status).toBe(200);
      const body = (await patchRes.json()) as {
        ok: boolean;
        purge: {
          unpublished: boolean;
          slaWithin60Minutes: boolean;
          purgedKeys: string[];
          revalidatedPaths: string[];
          queuedJobId: string | null;
          auditLogId: string | null;
        };
      };

      expect(body.ok).toBe(true);
      expect(unpublishedId).toBe('photo-education-corridor');
      expect(body.purge.unpublished).toBe(true);
      expect(body.purge.slaWithin60Minutes).toBe(true);
      expect(purgedKeysRecorded).toEqual([
        'gallery/community-education/edu-400.avif',
        'gallery/community-education/edu-800.webp',
      ]);
      expect(invalidatedRoutesRecorded).toEqual([
        '/gallery',
        '/videos',
        '/gallery/community-education',
      ]);
      expect(queries.some((q) => q.text.includes('INSERT INTO ledger.background_jobs'))).toBe(
        true,
      );
      expect(queries.some((q) => q.text.includes('INSERT INTO ledger.audit_logs'))).toBe(true);

      // Payload afterChange hook also schedules purge cleanly when transitioning to withdrawn
      const hookQueries: string[] = [];
      await purgeWithdrawnMediaAfterChange({
        doc: { id: 'm-99', albumSlug: 'daily-annadhanam', consentStatus: 'withdrawn' },
        previousDoc: { id: 'm-99', albumSlug: 'daily-annadhanam', consentStatus: 'recorded' },
        req: mockPayloadRequest(
          { id: 'u-content', role: 'Content', isActive: true },
          {
            jobExecutor: {
              async query<R>(text: string) {
                hookQueries.push(text);
                return { rows: [{ id: 'job-hook-1', status: 'pending' }] as unknown as R[] };
              },
            },
          },
        ),
        collection: MediaItems,
        operation: 'update',
        context: {},
      } as never);
      expect(hookQueries.some((t) => t.includes('ledger.background_jobs'))).toBe(true);
    });

    it('MG-10 (REQ-1): should register media-albums and media-items collections in Payload config with media RBAC', async () => {
      const mod = await import('@payload-config');
      const resolved = await mod.default;
      expect(resolved.collections.some((c) => c.slug === 'media-albums')).toBe(true);
      expect(resolved.collections.some((c) => c.slug === 'media-items')).toBe(true);

      const publicMediaRead = await MediaItems.access?.read?.({
        req: mockPayloadRequest(undefined),
      });
      expect(publicMediaRead).toEqual({
        and: [
          { published: { equals: true } },
          { consentStatus: { equals: 'recorded' } },
        ],
      });

      const contentCanCreate = await MediaAlbums.access?.create?.({
        req: mockPayloadRequest({ id: 'u-content', role: 'Content', isActive: true }),
      });
      expect(contentCanCreate).toBe(true);

      const accountsCanCreate = await MediaItems.access?.create?.({
        req: mockPayloadRequest({ id: 'u-acc', role: 'Accounts', isActive: true }),
      });
      expect(accountsCanCreate).toBe(false);
    });
  });
});

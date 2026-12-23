import { randomUUID } from 'node:crypto';
import { assertPublishableMedia, clampFocalPoint } from './consentGuard';
import {
  MAX_BULK_PHOTOS,
  MAX_PHOTO_SIZE_BYTES,
  MediaValidationError,
  type ConsentStatus,
  type FocalPoint,
} from './mediaTypes';

export type BulkUploadItemStatus = 'pending' | 'uploaded' | 'failed';

export interface BulkUploadItemManifest {
  clientItemId: string;
  filename: string;
  sizeBytes: number;
  altText?: string;
  consentStatus?: ConsentStatus;
  minorDepicted?: boolean;
  consentRef?: string;
  focalPoint?: Partial<FocalPoint>;
  published?: boolean;
}

export interface BulkUploadItemRecord {
  clientItemId: string;
  filename: string;
  sizeBytes: number;
  altText: string;
  consentStatus: ConsentStatus;
  minorDepicted: boolean;
  consentRef: string | null;
  focalPoint: FocalPoint;
  published: boolean;
  status: BulkUploadItemStatus;
  attempts: number;
  uploadedAt: string | null;
  lastError: string | null;
}

export interface BulkUploadSession {
  uploadId: string;
  albumSlug: string;
  createdAt: string;
  updatedAt: string;
  items: Map<string, BulkUploadItemRecord>;
}

export interface BulkUploadSessionSnapshot {
  uploadId: string;
  albumSlug: string;
  total: number;
  uploaded: number;
  failed: number;
  pending: number;
  completed: boolean;
  resumableItemIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UploadItemProcessResult {
  skippedAlreadyUploaded: boolean;
  item: BulkUploadItemRecord;
  snapshot: BulkUploadSessionSnapshot;
}

/**
 * Coordinates resumable bulk uploads of up to 100 photos (<= 25 MB each),
 * deduplicating completed `clientItemId` parts when interrupted sessions resume.
 */
export class BulkUploadManager {
  private readonly sessions = new Map<string, BulkUploadSession>();

  /**
   * Initializes a new resumable bulk upload batch validating item count and file sizes.
   */
  initSession(params: {
    albumSlug: string;
    items: readonly BulkUploadItemManifest[];
    now?: Date;
  }): BulkUploadSessionSnapshot {
    const albumSlug = params.albumSlug.trim();
    if (!albumSlug) {
      throw new MediaValidationError('albumSlug is required', 'albumSlug');
    }

    if (params.items.length === 0) {
      throw new MediaValidationError('At least one photo manifest is required', 'items');
    }

    if (params.items.length > MAX_BULK_PHOTOS) {
      throw new MediaValidationError(
        `Bulk upload batches cannot exceed ${MAX_BULK_PHOTOS} photos`,
        'items',
      );
    }

    const itemsMap = new Map<string, BulkUploadItemRecord>();
    for (const rawItem of params.items) {
      const clientItemId = rawItem.clientItemId.trim();
      const filename = rawItem.filename.trim();
      if (!clientItemId || !filename) {
        throw new MediaValidationError(
          'Each bulk upload item requires non-empty clientItemId and filename',
          'items',
        );
      }
      if (itemsMap.has(clientItemId)) {
        throw new MediaValidationError(
          `Duplicate clientItemId in bulk manifest: ${clientItemId}`,
          'clientItemId',
        );
      }
      if (
        !Number.isFinite(rawItem.sizeBytes) ||
        rawItem.sizeBytes <= 0 ||
        rawItem.sizeBytes > MAX_PHOTO_SIZE_BYTES
      ) {
        throw new MediaValidationError(
          `Photo "${filename}" exceeds maximum ${MAX_PHOTO_SIZE_BYTES} bytes (25 MB)`,
          'sizeBytes',
        );
      }

      const published = Boolean(rawItem.published);
      const altText = rawItem.altText?.trim() ?? '';
      const consentStatus: ConsentStatus = rawItem.consentStatus ?? 'pending';
      const minorDepicted = Boolean(rawItem.minorDepicted);
      const consentRef = rawItem.consentRef?.trim() || null;

      assertPublishableMedia({
        mediaKind: 'photo',
        altText,
        consentStatus,
        minorDepicted,
        consentRef,
        published,
      });

      itemsMap.set(clientItemId, {
        clientItemId,
        filename,
        sizeBytes: rawItem.sizeBytes,
        altText,
        consentStatus,
        minorDepicted,
        consentRef,
        focalPoint: clampFocalPoint(rawItem.focalPoint),
        published,
        status: 'pending',
        attempts: 0,
        uploadedAt: null,
        lastError: null,
      });
    }

    const nowIso = (params.now ?? new Date()).toISOString();
    const uploadId = randomUUID();
    const session: BulkUploadSession = {
      uploadId,
      albumSlug,
      createdAt: nowIso,
      updatedAt: nowIso,
      items: itemsMap,
    };

    this.sessions.set(uploadId, session);
    return this.buildSnapshot(session);
  }

  /**
   * Returns current session progress and remaining `resumableItemIds` (`pending` or `failed`).
   */
  getSnapshot(uploadId: string): BulkUploadSessionSnapshot {
    const session = this.sessions.get(uploadId.trim());
    if (!session) {
      throw new MediaValidationError(`Bulk upload session not found: ${uploadId}`, 'uploadId');
    }
    return this.buildSnapshot(session);
  }

  /**
   * Processes or resumes a single item in the batch, skipping items already marked `uploaded`.
   */
  async processItem(
    params: {
      uploadId: string;
      clientItemId: string;
      payload?: Buffer;
      now?: Date;
    },
    processor?: (item: BulkUploadItemRecord, payload?: Buffer) => Promise<void>,
  ): Promise<UploadItemProcessResult> {
    const session = this.sessions.get(params.uploadId.trim());
    if (!session) {
      throw new MediaValidationError(
        `Bulk upload session not found: ${params.uploadId}`,
        'uploadId',
      );
    }

    const item = session.items.get(params.clientItemId.trim());
    if (!item) {
      throw new MediaValidationError(
        `Bulk upload item not found: ${params.clientItemId}`,
        'clientItemId',
      );
    }

    if (item.status === 'uploaded') {
      return {
        skippedAlreadyUploaded: true,
        item: { ...item },
        snapshot: this.buildSnapshot(session),
      };
    }

    const nowIso = (params.now ?? new Date()).toISOString();
    item.attempts += 1;

    try {
      if (params.payload && params.payload.length > MAX_PHOTO_SIZE_BYTES) {
        throw new MediaValidationError(
          `Uploaded buffer exceeds maximum ${MAX_PHOTO_SIZE_BYTES} bytes (25 MB)`,
          'payload',
        );
      }

      if (processor) {
        await processor({ ...item }, params.payload);
      }

      item.status = 'uploaded';
      item.uploadedAt = nowIso;
      item.lastError = null;
      session.updatedAt = nowIso;

      return {
        skippedAlreadyUploaded: false,
        item: { ...item },
        snapshot: this.buildSnapshot(session),
      };
    } catch (error) {
      item.status = 'failed';
      item.lastError =
        error instanceof Error ? error.message : 'Bulk item upload interrupted';
      session.updatedAt = nowIso;
      throw error;
    }
  }

  private buildSnapshot(session: BulkUploadSession): BulkUploadSessionSnapshot {
    let uploaded = 0;
    let failed = 0;
    let pending = 0;
    const resumableItemIds: string[] = [];

    for (const item of session.items.values()) {
      if (item.status === 'uploaded') {
        uploaded += 1;
      } else if (item.status === 'failed') {
        failed += 1;
        resumableItemIds.push(item.clientItemId);
      } else {
        pending += 1;
        resumableItemIds.push(item.clientItemId);
      }
    }

    const total = session.items.size;
    return {
      uploadId: session.uploadId,
      albumSlug: session.albumSlug,
      total,
      uploaded,
      failed,
      pending,
      completed: total > 0 && uploaded === total,
      resumableItemIds,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }
}

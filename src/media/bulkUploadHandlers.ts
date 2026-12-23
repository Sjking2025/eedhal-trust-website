import { NextResponse } from 'next/server';
import {
  assertPermission,
  AuthGuardError,
  assertStaffSession,
  RbacAuthorizationError,
  resolveStaffSessionFromRequest,
  type StaffSessionVerifier,
} from '@/auth';
import {
  BulkUploadManager,
  type BulkUploadItemManifest,
  type BulkUploadItemRecord,
} from './bulkUploadSession';
import { MediaValidationError } from './mediaTypes';

const defaultBulkManager = new BulkUploadManager();

export interface BulkUploadApiDeps {
  verifySession?: StaffSessionVerifier;
  manager?: BulkUploadManager;
  processItem?: (item: BulkUploadItemRecord, payload?: Buffer) => Promise<void>;
  nowMs?: number;
}

/**
 * Coordinates resumable 100-photo bulk uploads (`init`, `part`, `status`) behind staff MFA & RBAC.
 */
export async function handleBulkUploadPost(
  request: Request,
  deps: BulkUploadApiDeps = {},
): Promise<NextResponse> {
  try {
    const session = await resolveStaffSessionFromRequest(request, deps.verifySession);
    assertStaffSession(session, deps.nowMs);
    assertPermission(session.role, 'media', 'create');

    const body = (await request.json().catch(() => null)) as {
      mode?: unknown;
      uploadId?: unknown;
      albumSlug?: unknown;
      items?: unknown;
      clientItemId?: unknown;
    } | null;

    const manager = deps.manager ?? defaultBulkManager;
    const mode = typeof body?.mode === 'string' ? body.mode.trim() : '';

    if (mode === 'init') {
      const albumSlug =
        typeof body?.albumSlug === 'string' ? body.albumSlug : '';
      const items = Array.isArray(body?.items)
        ? (body.items as BulkUploadItemManifest[])
        : [];
      const snapshot = manager.initSession({ albumSlug, items });
      return NextResponse.json(snapshot, { status: 201 });
    }

    if (mode === 'part') {
      const uploadId =
        typeof body?.uploadId === 'string' ? body.uploadId : '';
      const clientItemId =
        typeof body?.clientItemId === 'string' ? body.clientItemId : '';
      const result = await manager.processItem(
        { uploadId, clientItemId },
        deps.processItem,
      );
      return NextResponse.json(result, { status: 200 });
    }

    if (mode === 'status') {
      const uploadId =
        typeof body?.uploadId === 'string' ? body.uploadId : '';
      const snapshot = manager.getSnapshot(uploadId);
      return NextResponse.json(snapshot, { status: 200 });
    }

    return NextResponse.json(
      { error: 'mode must be one of "init", "part", or "status"' },
      { status: 400 },
    );
  } catch (error) {
    if (error instanceof AuthGuardError || error instanceof RbacAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof MediaValidationError) {
      return NextResponse.json(
        { error: error.message, field: error.field },
        { status: error.statusCode },
      );
    }
    throw error;
  }
}

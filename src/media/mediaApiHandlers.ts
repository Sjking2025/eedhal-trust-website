import { NextResponse } from 'next/server';
import {
  assertPermission,
  AuthGuardError,
  assertStaffSession,
  extractRequestIp,
  RbacAuthorizationError,
  resolveStaffSessionFromRequest,
  type StaffSessionVerifier,
} from '@/auth';
import type { LedgerExecutor, LedgerQueryClient } from '@/db/ledgerService';
import { assertPublishableMedia, toPrivacyEnhancedYouTubeEmbedUrl } from './consentGuard';
import {
  scheduleConsentWithdrawalPurge,
  type ConsentWithdrawalDeps,
} from './consentPurgeService';
import { MediaValidationError, type PublishableMediaCandidate } from './mediaTypes';

export interface MediaItemsApiDeps {
  verifySession?: StaffSessionVerifier;
  saveItem?: (item: PublishableMediaCandidate & Record<string, unknown>) => Promise<{ id: string }>;
  purgeDeps?: ConsentWithdrawalDeps;
  jobExecutor?: LedgerExecutor;
  auditClient?: LedgerQueryClient;
  nowMs?: number;
}

function handleApiError(error: unknown): NextResponse {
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

/**
 * Validates and persists a media item (`POST /api/media/items`), blocking unconsented
 * or alt-text-less publications with HTTP 422.
 */
export async function handleMediaItemsPost(
  request: Request,
  deps: MediaItemsApiDeps = {},
): Promise<NextResponse> {
  try {
    const session = await resolveStaffSessionFromRequest(request, deps.verifySession);
    assertStaffSession(session, deps.nowMs);
    assertPermission(session.role, 'media', 'create');

    const body = (await request.json().catch(() => null)) as
      | (PublishableMediaCandidate & Record<string, unknown>)
      | null;

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Valid JSON payload is required' }, { status: 400 });
    }

    const candidate: PublishableMediaCandidate & Record<string, unknown> = {
      ...body,
      mediaKind: body.mediaKind === 'video' ? 'video' : 'photo',
      altText: typeof body.altText === 'string' ? body.altText : '',
      consentStatus: typeof body.consentStatus === 'string' ? body.consentStatus : 'pending',
      published: Boolean(body.published),
    };

    if (
      candidate.mediaKind === 'video' &&
      candidate.videoSource === 'youtube' &&
      typeof candidate.videoUrl === 'string'
    ) {
      const normalized = toPrivacyEnhancedYouTubeEmbedUrl(candidate.videoUrl);
      if (normalized) {
        candidate.videoUrl = normalized;
      }
    }

    assertPublishableMedia(candidate);

    const saved = deps.saveItem
      ? await deps.saveItem(candidate)
      : { id: 'media-validated' };

    return NextResponse.json(
      {
        id: saved.id,
        published: Boolean(candidate.published),
        consentStatus: candidate.consentStatus,
        videoUrl: candidate.videoUrl ?? null,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Updates consent state (`PATCH /api/media/items`), immediately triggering the 1-hour purge
 * and cache invalidation flow whenever `consentStatus` is set to `"withdrawn"`.
 */
export async function handleMediaItemsPatch(
  request: Request,
  deps: MediaItemsApiDeps = {},
): Promise<NextResponse> {
  try {
    const session = await resolveStaffSessionFromRequest(request, deps.verifySession);
    assertStaffSession(session, deps.nowMs);
    assertPermission(session.role, 'media', 'update');

    const body = (await request.json().catch(() => null)) as {
      itemId?: unknown;
      albumSlug?: unknown;
      consentStatus?: unknown;
      derivativeKeys?: unknown;
      reason?: unknown;
    } | null;

    const itemId = typeof body?.itemId === 'string' ? body.itemId.trim() : '';
    if (!itemId) {
      return NextResponse.json({ error: 'itemId is required' }, { status: 400 });
    }

    if (body?.consentStatus === 'withdrawn') {
      const derivativeKeys = Array.isArray(body.derivativeKeys)
        ? body.derivativeKeys.filter((k): k is string => typeof k === 'string')
        : [];

      const purge = await scheduleConsentWithdrawalPurge(
        {
          itemId,
          albumSlug: typeof body.albumSlug === 'string' ? body.albumSlug : undefined,
          derivativeKeys,
          actorUserId: session.userId,
          actorRole: session.role,
          reason: typeof body.reason === 'string' ? body.reason : undefined,
          ipAddress: extractRequestIp(request),
        },
        {
          ...deps.purgeDeps,
          jobExecutor: deps.purgeDeps?.jobExecutor ?? deps.jobExecutor,
          auditClient: deps.purgeDeps?.auditClient ?? deps.auditClient,
        },
      );

      return NextResponse.json({ ok: true, purge }, { status: 200 });
    }

    return NextResponse.json({ ok: true, itemId }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

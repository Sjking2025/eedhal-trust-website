import { NextResponse } from 'next/server';
import type { LedgerQueryClient } from '@/db/ledgerService';
import { maskPan, recordAuditEvent } from './auditLogger';
import { assertPermission, RbacAuthorizationError } from './rbac';
import { AuthGuardError, assertStaffSession } from './sessionGuard';
import {
  createAuditPoolExecutor,
  extractRequestIp,
  resolveStaffSessionFromRequest,
  type StaffSessionVerifier,
} from './staffSessionAdapter';

export interface UnmaskPanDeps {
  verifySession?: StaffSessionVerifier;
  auditClient?: LedgerQueryClient;
  lookupDonorPan?: (donorId: string) => Promise<string | null>;
  nowMs?: number;
}

const MIN_UNMASK_REASON_LENGTH = 5;

/**
 * Handles `POST /api/staff/unmask-pan`, enforcing active MFA session, RBAC `pan_unmask`,
 * mandatory reason (>= 5 chars), and immutable `PAN_UNMASK` audit logging before disclosure.
 */
export async function handleUnmaskPanPost(
  request: Request,
  deps: UnmaskPanDeps = {},
): Promise<NextResponse> {
  let poolWrapper: { client: LedgerQueryClient; close: () => Promise<void> } | null = null;

  try {
    const session = await resolveStaffSessionFromRequest(request, deps.verifySession);
    assertStaffSession(session, deps.nowMs);
    assertPermission(session.role, 'pan_unmask', 'unmask');

    const body = (await request.json().catch(() => null)) as
      | { donorId?: unknown; reason?: unknown }
      | null;

    const donorId = typeof body?.donorId === 'string' ? body.donorId.trim() : '';
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';

    if (!donorId) {
      return NextResponse.json(
        { error: 'donorId is required' },
        { status: 400 },
      );
    }

    if (reason.length < MIN_UNMASK_REASON_LENGTH) {
      return NextResponse.json(
        {
          error:
            'A documented verification reason (at least 5 characters) is required to unmask PAN',
        },
        { status: 403 },
      );
    }

    if (!deps.lookupDonorPan) {
      return NextResponse.json(
        { error: 'Donor PAN lookup provider is not configured' },
        { status: 503 },
      );
    }

    const fullPan = await deps.lookupDonorPan(donorId);
    if (!fullPan) {
      return NextResponse.json(
        { error: 'Donor record not found' },
        { status: 404 },
      );
    }

    const auditClient =
      deps.auditClient ?? (poolWrapper = createAuditPoolExecutor()).client;

    const auditResult = await recordAuditEvent(auditClient, {
      actorUserId: session.userId,
      actorRole: session.role,
      action: 'PAN_UNMASK',
      targetTable: 'donors',
      targetId: donorId,
      metadata: {
        reason,
        pan: fullPan,
      },
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json(
      {
        donorId,
        pan: fullPan,
        maskedPan: maskPan(fullPan),
        auditLogId: auditResult.id,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof AuthGuardError || error instanceof RbacAuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    throw error;
  } finally {
    if (poolWrapper) {
      await poolWrapper.close();
    }
  }
}

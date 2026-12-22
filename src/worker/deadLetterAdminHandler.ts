import { NextResponse } from 'next/server';
import {
  assertPermission,
  AuthGuardError,
  assertStaffSession,
  extractRequestIp,
  RbacAuthorizationError,
  recordAuditEvent,
  resolveStaffSessionFromRequest,
  type StaffSessionVerifier,
} from '@/auth';
import {
  DEAD_LETTER_RESOLUTION_STATUSES,
  JobQueueValidationError,
  type DeadLetterResolutionStatus,
} from '@/db/jobQueueTypes';
import type { LedgerExecutor } from '@/db/ledgerService';
import { createWorkerPool } from './index';
import {
  dismissDeadLetterJob,
  listDeadLetterJobs,
  requeueDeadLetterJob,
} from './jobQueueService';

export interface DeadLetterAdminDeps {
  verifySession?: StaffSessionVerifier;
  executor?: LedgerExecutor;
  nowMs?: number;
}

function isValidDeadLetterStatusFilter(
  value: string,
): value is DeadLetterResolutionStatus | 'all' {
  return (
    value === 'all' ||
    (DEAD_LETTER_RESOLUTION_STATUSES as readonly string[]).includes(value)
  );
}

/**
 * Handles `GET /api/admin/dead-letter-jobs`, enforcing active staff MFA session,
 * RBAC `settings:read`, and optional `status` / `limit` query filtering.
 */
export async function handleDeadLetterGet(
  request: Request,
  deps: DeadLetterAdminDeps = {},
): Promise<NextResponse> {
  let ownedPool: ReturnType<typeof createWorkerPool> | null = null;

  try {
    const session = await resolveStaffSessionFromRequest(request, deps.verifySession);
    assertStaffSession(session, deps.nowMs);
    assertPermission(session.role, 'settings', 'read');

    const url = new URL(request.url);
    const rawStatus = url.searchParams.get('status');
    let status: DeadLetterResolutionStatus | 'all' = 'unresolved';
    if (rawStatus !== null) {
      if (!isValidDeadLetterStatusFilter(rawStatus)) {
        return NextResponse.json(
          {
            error: `Invalid status filter. Expected 'all' or one of: ${DEAD_LETTER_RESOLUTION_STATUSES.join(', ')}`,
          },
          { status: 400 },
        );
      }
      status = rawStatus;
    }

    const rawLimit = url.searchParams.get('limit');
    let limit: number | undefined;
    if (rawLimit !== null && rawLimit.trim() !== '') {
      const parsedLimit = Number(rawLimit);
      if (!Number.isFinite(parsedLimit) || !Number.isInteger(parsedLimit) || parsedLimit < 1) {
        return NextResponse.json(
          { error: 'limit must be a positive integer' },
          { status: 400 },
        );
      }
      limit = parsedLimit;
    }

    const executor = deps.executor ?? (ownedPool = createWorkerPool());
    const jobs = await listDeadLetterJobs(executor, { status, limit });

    return NextResponse.json({ jobs }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthGuardError || error instanceof RbacAuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    throw error;
  } finally {
    if (ownedPool) {
      await ownedPool.end();
    }
  }
}

/**
 * Handles `POST /api/admin/dead-letter-jobs`, enforcing active staff MFA session,
 * RBAC `settings:update`, requeue/dismiss resolution, and `SETTINGS_EDIT` audit logging.
 */
export async function handleDeadLetterPost(
  request: Request,
  deps: DeadLetterAdminDeps = {},
): Promise<NextResponse> {
  let ownedPool: ReturnType<typeof createWorkerPool> | null = null;

  try {
    const session = await resolveStaffSessionFromRequest(request, deps.verifySession);
    assertStaffSession(session, deps.nowMs);
    assertPermission(session.role, 'settings', 'update');

    const body = (await request.json().catch(() => null)) as
      | { deadLetterId?: unknown; action?: unknown; note?: unknown }
      | null;

    const deadLetterId =
      typeof body?.deadLetterId === 'string' ? body.deadLetterId.trim() : '';
    const action = body?.action;
    const note =
      typeof body?.note === 'string' && body.note.trim().length > 0
        ? body.note.trim()
        : undefined;

    if (!deadLetterId) {
      return NextResponse.json(
        { error: 'deadLetterId is required' },
        { status: 400 },
      );
    }

    if (action !== 'requeue' && action !== 'dismiss') {
      return NextResponse.json(
        { error: "action must be 'requeue' or 'dismiss'" },
        { status: 400 },
      );
    }

    const executor = deps.executor ?? (ownedPool = createWorkerPool());

    const result =
      action === 'requeue'
        ? await requeueDeadLetterJob(executor, {
            deadLetterId,
            resolvedBy: session.userId,
            note,
          })
        : await dismissDeadLetterJob(executor, {
            deadLetterId,
            resolvedBy: session.userId,
            note,
          });

    const auditResult = await recordAuditEvent(executor, {
      actorUserId: session.userId,
      actorRole: session.role,
      action: 'SETTINGS_EDIT',
      targetTable: 'ledger.dead_letter_jobs',
      targetId: deadLetterId,
      metadata: {
        action,
        note,
      },
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json(
      {
        action,
        result,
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
    if (error instanceof JobQueueValidationError) {
      const status = error.message.startsWith('Dead-letter job not found:')
        ? 404
        : 400;
      return NextResponse.json(
        { error: error.message },
        { status },
      );
    }
    throw error;
  } finally {
    if (ownedPool) {
      await ownedPool.end();
    }
  }
}

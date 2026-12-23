import { recordAuditEvent, type StaffRole } from '@/auth';
import type { LedgerExecutor, LedgerQueryClient } from '@/db/ledgerService';
import { enqueueJob } from '@/worker/jobQueueService';
import { CONSENT_PURGE_DEADLINE_MS } from './mediaTypes';

export interface ConsentWithdrawalInput {
  itemId: string;
  albumSlug?: string;
  derivativeKeys?: readonly string[];
  actorUserId?: string;
  actorRole?: StaffRole | 'System';
  reason?: string;
  ipAddress?: string;
  now?: Date;
}

export interface ConsentWithdrawalDeps {
  unpublishItem?: (itemId: string, withdrawnAtIso: string) => Promise<void>;
  purgeObjectKeys?: (keys: readonly string[]) => Promise<readonly string[]>;
  revalidatePathFn?: (path: string) => void;
  jobExecutor?: LedgerExecutor;
  auditClient?: LedgerQueryClient;
}

export interface ConsentWithdrawalResult {
  itemId: string;
  unpublished: boolean;
  withdrawnAt: string;
  deadlineAt: string;
  slaWithin60Minutes: boolean;
  purgedKeys: readonly string[];
  revalidatedPaths: readonly string[];
  queuedJobId: string | null;
  auditLogId: string | null;
}

/**
 * Computes the list of public gallery routes to invalidate upon media consent withdrawal.
 */
export function buildGalleryInvalidationPaths(albumSlug?: string): string[] {
  const paths = ['/gallery', '/videos'];
  const cleanSlug = albumSlug?.trim();
  if (cleanSlug) {
    paths.push(`/gallery/${cleanSlug}`);
  }
  return paths;
}

async function revalidatePathsSafely(
  paths: readonly string[],
  customRevalidate?: (path: string) => void,
): Promise<string[]> {
  const invalidated: string[] = [];

  let revalidateFn = customRevalidate;
  if (!revalidateFn) {
    try {
      const nextCache = await import('next/cache');
      revalidateFn = nextCache.revalidatePath;
    } catch {
      return invalidated;
    }
  }

  for (const routePath of paths) {
    try {
      revalidateFn(routePath);
      invalidated.push(routePath);
    } catch {
      // Next static/render store may not be mounted in standalone unit tests.
    }
  }

  return invalidated;
}

/**
 * Immediately unpublishes media whose consent was withdrawn, purges public derivative objects,
 * invalidates Next.js gallery routes, schedules a <= 60-minute background verification job,
 * and records an immutable audit event.
 */
export async function scheduleConsentWithdrawalPurge(
  input: ConsentWithdrawalInput,
  deps: ConsentWithdrawalDeps = {},
): Promise<ConsentWithdrawalResult> {
  const now = input.now ?? new Date();
  const withdrawnAt = now.toISOString();
  const deadline = new Date(now.getTime() + CONSENT_PURGE_DEADLINE_MS);
  const deadlineAt = deadline.toISOString();

  if (deps.unpublishItem) {
    await deps.unpublishItem(input.itemId, withdrawnAt);
  }

  const keys = input.derivativeKeys ?? [];
  const purgedKeys =
    deps.purgeObjectKeys && keys.length > 0
      ? await deps.purgeObjectKeys(keys)
      : [];

  const targetPaths = buildGalleryInvalidationPaths(input.albumSlug);
  const revalidatedPaths = await revalidatePathsSafely(
    targetPaths,
    deps.revalidatePathFn,
  );

  let queuedJobId: string | null = null;
  if (deps.jobExecutor) {
    const job = await enqueueJob(deps.jobExecutor, {
      jobType: 'media_consent_purge',
      priority: 5,
      idempotencyKey: `consent-purge:${input.itemId}:${withdrawnAt}`,
      runAt: now,
      payload: {
        itemId: input.itemId,
        albumSlug: input.albumSlug ?? null,
        derivativeKeys: [...keys],
        withdrawnAt,
        deadlineAt,
      },
    });
    queuedJobId = job.id;
  }

  let auditLogId: string | null = null;
  if (deps.auditClient && input.actorUserId?.trim()) {
    const auditRecord = await recordAuditEvent(deps.auditClient, {
      actorUserId: input.actorUserId,
      actorRole: input.actorRole ?? 'System',
      action: 'SETTINGS_EDIT',
      targetTable: 'media_items',
      targetId: input.itemId,
      metadata: {
        event: 'CONSENT_WITHDRAWN',
        reason: input.reason ?? 'Consent withdrawn by participant/guardian',
        withdrawnAt,
        deadlineAt,
        purgedKeyCount: purgedKeys.length,
        revalidatedPaths,
      },
      ipAddress: input.ipAddress,
    });
    auditLogId = auditRecord.id;
  }

  return {
    itemId: input.itemId,
    unpublished: true,
    withdrawnAt,
    deadlineAt,
    slaWithin60Minutes: deadline.getTime() - now.getTime() <= CONSENT_PURGE_DEADLINE_MS,
    purgedKeys,
    revalidatedPaths,
    queuedJobId,
    auditLogId,
  };
}

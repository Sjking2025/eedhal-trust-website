import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
  type Where,
} from 'payload';
import { hasPermission, isStaffRole, type AuthAction, type StaffRole } from '@/auth';
import type { LedgerExecutor, LedgerQueryClient } from '@/db/ledgerService';
import { assertPublishableMedia, toPrivacyEnhancedYouTubeEmbedUrl } from '@/media/consentGuard';
import { scheduleConsentWithdrawalPurge } from '@/media/consentPurgeService';
import {
  CONSENT_STATUSES,
  MEDIA_KINDS,
  MediaValidationError,
  VIDEO_SOURCE_KINDS,
} from '@/media/mediaTypes';

function isActiveStaffWithMediaPermission(
  user: unknown,
  action: Extract<AuthAction, 'read' | 'create' | 'update' | 'delete'>,
): boolean {
  const candidate = user as { role?: unknown; isActive?: boolean | null } | null | undefined;
  if (!candidate || candidate.isActive === false || !isStaffRole(candidate.role)) {
    return false;
  }
  return hasPermission(candidate.role, 'media', action);
}

/**
 * Enforces AC-1 (non-empty altText + consentStatus = 'recorded' + Juvenile Justice §74 + video caps)
 * before Payload validation. Throws APIError(422) on failure.
 */
export const validateMediaItemBeforeValidate: CollectionBeforeValidateHook = ({
  data,
}) => {
  if (!data) {
    return data;
  }

  const nextData = { ...data };
  if (nextData.consentStatus === 'withdrawn') {
    nextData.published = false;
    nextData.withdrawnAt = nextData.withdrawnAt || new Date().toISOString();
  }

  if (
    nextData.mediaKind === 'video' &&
    nextData.videoSource === 'youtube' &&
    typeof nextData.videoUrl === 'string'
  ) {
    const normalized = toPrivacyEnhancedYouTubeEmbedUrl(nextData.videoUrl);
    if (normalized) {
      nextData.videoUrl = normalized;
    }
  }

  try {
    assertPublishableMedia({
      mediaKind: nextData.mediaKind === 'video' ? 'video' : 'photo',
      altText: typeof nextData.altText === 'string' ? nextData.altText : '',
      consentStatus:
        typeof nextData.consentStatus === 'string'
          ? nextData.consentStatus
          : 'pending',
      minorDepicted: Boolean(nextData.minorDepicted),
      consentRef:
        typeof nextData.consentRef === 'string' ? nextData.consentRef : null,
      published: Boolean(nextData.published),
      videoSource:
        nextData.videoSource === 'youtube' || nextData.videoSource === 'local'
          ? nextData.videoSource
          : null,
      videoUrl: typeof nextData.videoUrl === 'string' ? nextData.videoUrl : null,
      clipSizeBytes:
        typeof nextData.clipSizeBytes === 'number' ? nextData.clipSizeBytes : null,
      captionsText:
        typeof nextData.captionsText === 'string' ? nextData.captionsText : null,
      captionsVttUrl:
        typeof nextData.captionsVttUrl === 'string'
          ? nextData.captionsVttUrl
          : null,
    });
  } catch (error) {
    if (error instanceof MediaValidationError) {
      throw new APIError(error.message, 422);
    }
    throw error;
  }

  return nextData;
};

/**
 * Triggers 1-hour CDN/route invalidation & background purge job whenever consent is withdrawn.
 */
export const purgeWithdrawnMediaAfterChange: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  req,
}) => {
  const currentConsent = (doc as { consentStatus?: string }).consentStatus;
  const previousConsent = (previousDoc as { consentStatus?: string } | undefined)
    ?.consentStatus;

  if (currentConsent === 'withdrawn' && previousConsent !== 'withdrawn') {
    const dbPool = (req.payload?.db as { pool?: LedgerExecutor } | undefined)?.pool;
    const reqUser = req.user as { id?: string | number; role?: unknown } | undefined;
    const actorRole: StaffRole | 'System' = isStaffRole(reqUser?.role)
      ? reqUser.role
      : 'System';

    await scheduleConsentWithdrawalPurge(
      {
        itemId: String((doc as { id?: string | number }).id ?? ''),
        albumSlug:
          typeof (doc as { albumSlug?: unknown }).albumSlug === 'string'
            ? (doc as { albumSlug: string }).albumSlug
            : undefined,
        actorUserId: reqUser?.id ? String(reqUser.id) : undefined,
        actorRole,
      },
      {
        jobExecutor:
          (req.context?.jobExecutor as LedgerExecutor | undefined) ?? dbPool,
        auditClient:
          (req.context?.auditClient as LedgerQueryClient | undefined) ?? dbPool,
      },
    );
  }

  return doc;
};

export const MediaItems: CollectionConfig = {
  slug: 'media-items',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'albumSlug', 'mediaKind', 'consentStatus', 'published'],
  },
  access: {
    read: ({ req }) => {
      if (isActiveStaffWithMediaPermission(req.user, 'read')) {
        return true;
      }
      const publicFilter: Where = {
        and: [
          { published: { equals: true } },
          { consentStatus: { equals: 'recorded' } },
        ],
      };
      return publicFilter;
    },
    create: ({ req }) => isActiveStaffWithMediaPermission(req.user, 'create'),
    update: ({ req }) => isActiveStaffWithMediaPermission(req.user, 'update'),
    delete: ({ req }) => isActiveStaffWithMediaPermission(req.user, 'delete'),
  },
  hooks: {
    beforeValidate: [validateMediaItemBeforeValidate],
    afterChange: [purgeWithdrawnMediaAfterChange],
  },
  fields: [
    {
      name: 'albumSlug',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'mediaKind',
      type: 'select',
      required: true,
      defaultValue: 'photo',
      options: MEDIA_KINDS.map((k) => ({ label: k, value: k })),
    },
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'caption',
      type: 'textarea',
    },
    {
      name: 'altText',
      type: 'text',
    },
    {
      name: 'consentStatus',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: CONSENT_STATUSES.map((s) => ({ label: s, value: s })),
      index: true,
    },
    {
      name: 'minorDepicted',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'consentRef',
      type: 'text',
    },
    {
      name: 'focalX',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 0.5,
    },
    {
      name: 'focalY',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 0.5,
    },
    {
      name: 'imageUrl',
      type: 'text',
      required: true,
    },
    {
      name: 'videoSource',
      type: 'select',
      options: VIDEO_SOURCE_KINDS.map((s) => ({ label: s, value: s })),
    },
    {
      name: 'videoUrl',
      type: 'text',
    },
    {
      name: 'clipSizeBytes',
      type: 'number',
      min: 0,
    },
    {
      name: 'captionsText',
      type: 'textarea',
    },
    {
      name: 'captionsVttUrl',
      type: 'text',
    },
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: false,
      required: true,
      index: true,
    },
    {
      name: 'withdrawnAt',
      type: 'text',
    },
  ],
};

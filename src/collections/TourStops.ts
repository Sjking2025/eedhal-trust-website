import {
  APIError,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
} from 'payload';
import { hasPermission, isStaffRole, type AuthAction } from '@/auth';

export const MAX_TOUR_VIDEO_DURATION_SECONDS = 8;

interface TourStopRequestUser {
  role?: unknown;
  isActive?: boolean | null;
}

function isActiveStaffWithPermission(
  user: unknown,
  action: Extract<AuthAction, 'read' | 'create' | 'update' | 'delete'>,
): boolean {
  const candidate = user as TourStopRequestUser | null | undefined;
  if (!candidate || candidate.isActive === false || !isStaffRole(candidate.role)) {
    return false;
  }
  return hasPermission(candidate.role, 'tour_stops', action);
}

/**
 * Enforces the 8-second cap on tour stop gate video clips before Payload validation.
 */
export const validateTourStopBeforeValidate: CollectionBeforeValidateHook = ({ data }) => {
  const duration = data?.videoDurationSeconds;
  if (
    typeof duration === 'number' &&
    Number.isFinite(duration) &&
    duration > MAX_TOUR_VIDEO_DURATION_SECONDS
  ) {
    throw new APIError('Gate clip duration must not exceed 8 seconds', 400);
  }
  return data;
};

export const TourStops: CollectionConfig = {
  slug: 'tour-stops',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['order', 'title', 'slug', 'published'],
  },
  access: {
    read: ({ req }) => {
      if (isActiveStaffWithPermission(req.user, 'read')) {
        return true;
      }
      return {
        published: {
          equals: true,
        },
      };
    },
    create: ({ req }) => isActiveStaffWithPermission(req.user, 'create'),
    update: ({ req }) => isActiveStaffWithPermission(req.user, 'update'),
    delete: ({ req }) => isActiveStaffWithPermission(req.user, 'delete'),
  },
  hooks: {
    beforeValidate: [validateTourStopBeforeValidate],
  },
  fields: [
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'order',
      type: 'number',
      required: true,
      min: 1,
      max: MAX_TOUR_VIDEO_DURATION_SECONDS,
      index: true,
    },
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'sceneLabel',
      type: 'text',
    },
    {
      name: 'scrollWindowLabel',
      type: 'text',
    },
    {
      name: 'headlineQuote',
      type: 'text',
    },
    {
      name: 'sceneTheme',
      type: 'select',
      defaultValue: 'paper',
      options: [
        { label: 'Documentary Film Overlay', value: 'film' },
        { label: 'Dark Charcoal Editorial', value: 'dark' },
        { label: 'Warm Cream Paper', value: 'paper' },
        { label: 'French Green Identity', value: 'french-green' },
      ],
    },
    {
      name: 'locationLabel',
      type: 'text',
      required: true,
    },
    {
      name: 'activitySummary',
      type: 'textarea',
      required: true,
    },
    {
      name: 'costContext',
      type: 'text',
      required: true,
    },
    {
      name: 'body',
      type: 'textarea',
      required: true,
    },
    {
      name: 'ctaLabel',
      type: 'text',
      required: true,
    },
    {
      name: 'ctaHref',
      type: 'text',
      required: true,
    },
    {
      name: 'fallbackStillUrl',
      type: 'text',
      required: true,
    },
    {
      name: 'fallbackStillAlt',
      type: 'text',
      required: true,
    },
    {
      name: 'videoClipUrl',
      type: 'text',
    },
    {
      name: 'videoDurationSeconds',
      type: 'number',
      min: 0,
      max: MAX_TOUR_VIDEO_DURATION_SECONDS,
    },
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: true,
      required: true,
    },
  ],
};

import { type CollectionConfig } from 'payload';
import { hasPermission, isStaffRole, type AuthAction } from '@/auth';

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

export const MediaAlbums: CollectionConfig = {
  slug: 'media-albums',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'activityTag', 'eventDate', 'published'],
  },
  access: {
    read: ({ req }) => {
      if (isActiveStaffWithMediaPermission(req.user, 'read')) {
        return true;
      }
      return {
        published: {
          equals: true,
        },
      };
    },
    create: ({ req }) => isActiveStaffWithMediaPermission(req.user, 'create'),
    update: ({ req }) => isActiveStaffWithMediaPermission(req.user, 'update'),
    delete: ({ req }) => isActiveStaffWithMediaPermission(req.user, 'delete'),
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
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
      required: true,
    },
    {
      name: 'activityTag',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'eventDate',
      type: 'text',
    },
    {
      name: 'locationLabel',
      type: 'text',
      required: true,
    },
    {
      name: 'coverImageUrl',
      type: 'text',
      required: true,
    },
    {
      name: 'coverImageAlt',
      type: 'text',
      required: true,
    },
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: true,
      required: true,
    },
  ],
};

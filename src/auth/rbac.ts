export const STAFF_ROLES = [
  'Administrator',
  'Accounts',
  'Content',
  'Enquiries',
  'Auditor',
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export type AuthResource =
  | 'users'
  | 'settings'
  | 'bank_settings'
  | 'ledger'
  | 'ledger_approvals'
  | 'donations'
  | 'receipts'
  | 'tax_exports'
  | 'tour_stops'
  | 'media'
  | 'stories'
  | 'sponsors'
  | 'documents'
  | 'enquiries'
  | 'pan_unmask'
  | 'audit_logs';

export type AuthAction =
  | 'read'
  | 'create'
  | 'update'
  | 'delete'
  | 'approve'
  | 'export'
  | 'unmask';

const ALL_ACTIONS: readonly AuthAction[] = [
  'read',
  'create',
  'update',
  'delete',
  'approve',
  'export',
  'unmask',
];

const READ_ONLY: readonly AuthAction[] = ['read'];

/**
 * Error thrown when a staff role lacks permission for an RBAC resource/action.
 */
export class RbacAuthorizationError extends Error {
  readonly statusCode = 403;

  constructor(
    message: string,
    public readonly resource?: AuthResource,
    public readonly action?: AuthAction,
  ) {
    super(message);
    this.name = 'RbacAuthorizationError';
  }
}

/**
 * SRS §2.2 5-role RBAC permission matrix.
 * Audit logs are append-only/immutable at DB level, so Administrator only has read & export.
 * Auditor is strictly read-only across permitted oversight resources.
 */
export const PERMISSION_MATRIX: Record<
  StaffRole,
  Partial<Record<AuthResource, readonly AuthAction[]>>
> = {
  Administrator: {
    users: ALL_ACTIONS,
    settings: ALL_ACTIONS,
    bank_settings: ALL_ACTIONS,
    ledger: ALL_ACTIONS,
    ledger_approvals: ALL_ACTIONS,
    donations: ALL_ACTIONS,
    receipts: ALL_ACTIONS,
    tax_exports: ALL_ACTIONS,
    tour_stops: ALL_ACTIONS,
    media: ALL_ACTIONS,
    stories: ALL_ACTIONS,
    sponsors: ALL_ACTIONS,
    documents: ALL_ACTIONS,
    enquiries: ALL_ACTIONS,
    pan_unmask: ALL_ACTIONS,
    audit_logs: ['read', 'export'],
  },
  Accounts: {
    ledger: ['read', 'create', 'export'],
    ledger_approvals: ['read'],
    donations: ['read', 'create', 'update'],
    receipts: ['read', 'create', 'export'],
    tax_exports: ['read', 'export'],
    bank_settings: ['read'],
    pan_unmask: ['unmask'],
    documents: ['read'],
    audit_logs: ['read'],
  },
  Content: {
    tour_stops: ['read', 'create', 'update', 'delete'],
    media: ['read', 'create', 'update', 'delete'],
    stories: ['read', 'create', 'update', 'delete'],
    sponsors: ['read', 'create', 'update', 'delete'],
    documents: ['read', 'create', 'update', 'delete'],
    settings: ['read'],
  },
  Enquiries: {
    enquiries: ['read', 'create', 'update'],
    donations: ['read'],
    receipts: ['read'],
  },
  Auditor: {
    tour_stops: READ_ONLY,
    media: READ_ONLY,
    stories: READ_ONLY,
    sponsors: READ_ONLY,
    documents: READ_ONLY,
    donations: READ_ONLY,
    ledger: READ_ONLY,
    ledger_approvals: READ_ONLY,
    receipts: READ_ONLY,
    tax_exports: READ_ONLY,
    bank_settings: READ_ONLY,
    enquiries: READ_ONLY,
    settings: READ_ONLY,
    audit_logs: READ_ONLY,
    users: READ_ONLY,
  },
};

/**
 * Type guard verifying whether an arbitrary value is one of the 5 defined StaffRole values.
 */
export function isStaffRole(value: unknown): value is StaffRole {
  return (
    typeof value === 'string' &&
    (STAFF_ROLES as readonly string[]).includes(value)
  );
}

/**
 * Returns true if the given role is permitted to perform `action` on `resource`.
 */
export function hasPermission(
  role: unknown,
  resource: AuthResource,
  action: AuthAction,
): boolean {
  if (!isStaffRole(role)) {
    return false;
  }
  const allowedActions = PERMISSION_MATRIX[role][resource];
  if (!allowedActions) {
    return false;
  }
  return allowedActions.includes(action);
}

/**
 * Asserts that `role` has permission for `action` on `resource`, throwing
 * `RbacAuthorizationError` (HTTP 403) when denied.
 */
export function assertPermission(
  role: unknown,
  resource: AuthResource,
  action: AuthAction,
): void {
  if (!hasPermission(role, resource, action)) {
    throw new RbacAuthorizationError(
      `Role "${String(role)}" is not authorized to perform "${action}" on "${resource}"`,
      resource,
      action,
    );
  }
}

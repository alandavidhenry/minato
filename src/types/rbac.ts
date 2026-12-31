// Stored role values. 'Platform Admin' is shown to people as "Owner admin":
// the Minato team, who can reach every company (ADR-016).
export enum UserRole {
  PLATFORM_ADMIN = 'Platform Admin',
  CUSTOMER_ADMIN = 'Customer Admin',
  CUSTOMER_USER = 'Customer User'
}

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  [UserRole.PLATFORM_ADMIN]: 'Owner admin',
  [UserRole.CUSTOMER_ADMIN]: 'Customer admin',
  [UserRole.CUSTOMER_USER]: 'Customer user'
}

export function isUserRole(value: unknown): value is UserRole {
  return (Object.values(UserRole) as unknown[]).includes(value)
}

export function getRoleLabel(role: string): string {
  return isUserRole(role) ? ROLE_LABELS[role] : role
}

// Roles that have access to the owner admin portal
export const ADMIN_ROLES: readonly UserRole[] = [UserRole.PLATFORM_ADMIN]

// Roles for people who belong to a customer company
export const CUSTOMER_ROLES: readonly UserRole[] = [
  UserRole.CUSTOMER_ADMIN,
  UserRole.CUSTOMER_USER
]

export interface RBACUser {
  id: string
  name?: string | null
  email?: string | null
  image?: string | null
  roles: UserRole[]
}

export function hasRole(
  user: RBACUser | undefined | null,
  role: UserRole
): boolean {
  if (!user) return false
  return user.roles.includes(role)
}

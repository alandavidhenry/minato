// src/types/company-permissions.ts
// What a Customer Admin lets each of their users do. Reading and signing
// assigned documents needs no permission. Customer Admins hold every one.
// Only the ticks are stored (User.companyPermissions); the level name is
// worked out from them, so the two cannot disagree.
import { UserRole } from '@/types/rbac'

export const COMPANY_PERMISSIONS = [
  'ra:edit',
  'ra:approve',
  'completions:view',
  'files:view',
  'files:manage',
  'users:manage'
] as const

export type CompanyPermission = (typeof COMPANY_PERMISSIONS)[number]

export const COMPANY_PERMISSION_LABELS: Readonly<
  Record<CompanyPermission, string>
> = {
  'ra:edit': 'Create and edit risk assessments',
  'ra:approve': 'Complete and assign risk assessments',
  'completions:view': 'View team completions',
  'files:view': 'View files',
  'files:manage': 'Manage files',
  'users:manage': 'Manage users'
}

// A permission that makes no sense without another one brings it along
const IMPLIED: Partial<Record<CompanyPermission, CompanyPermission>> = {
  'ra:approve': 'ra:edit',
  'files:manage': 'files:view'
}

export const ACCESS_LEVELS = {
  Worker: [],
  Supervisor: ['ra:edit', 'completions:view', 'files:view'],
  Manager: [
    'ra:edit',
    'ra:approve',
    'completions:view',
    'files:view',
    'files:manage'
  ]
} as const satisfies Record<string, readonly CompanyPermission[]>

export type AccessLevel = keyof typeof ACCESS_LEVELS

function isCompanyPermission(value: unknown): value is CompanyPermission {
  return (COMPANY_PERMISSIONS as readonly unknown[]).includes(value)
}

/** Known permissions only, with implied ones added, in a fixed order */
export function normaliseCompanyPermissions(
  value: unknown
): CompanyPermission[] {
  const held = new Set<CompanyPermission>()
  for (const item of Array.isArray(value) ? value : []) {
    if (!isCompanyPermission(item)) continue
    held.add(item)
    const implied = IMPLIED[item]
    if (implied) held.add(implied)
  }
  return COMPANY_PERMISSIONS.filter((permission) => held.has(permission))
}

/** True for an array holding nothing but known permissions */
export function isCompanyPermissionList(
  value: unknown
): value is CompanyPermission[] {
  return Array.isArray(value) && value.every(isCompanyPermission)
}

/** The preset these ticks match exactly, or 'Custom' */
export function getAccessLevel(value: unknown): AccessLevel | 'Custom' {
  const held = normaliseCompanyPermissions(value).join()
  const match = (Object.keys(ACCESS_LEVELS) as AccessLevel[]).find(
    (level) => ACCESS_LEVELS[level].join() === held
  )
  return match ?? 'Custom'
}

/** What this person may do within a company they are allowed into */
export function getEffectivePermissions(user: {
  roles: readonly UserRole[]
  companyPermissions?: unknown
}): readonly CompanyPermission[] {
  if (
    user.roles.includes(UserRole.CUSTOMER_ADMIN) ||
    user.roles.includes(UserRole.PLATFORM_ADMIN)
  ) {
    return COMPANY_PERMISSIONS
  }
  if (!user.roles.includes(UserRole.CUSTOMER_USER)) return []
  return normaliseCompanyPermissions(user.companyPermissions)
}

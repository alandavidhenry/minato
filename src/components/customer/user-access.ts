// What the user dialog and table work out from a person's role and ticks
import type { CompanyUser } from '@/lib/company-users'
import {
  ACCESS_LEVELS,
  getAccessLevel,
  normaliseCompanyPermissions,
  type AccessLevel,
  type CompanyPermission
} from '@/types/company-permissions'
import { UserRole } from '@/types/rbac'

export const COMPANY_ADMIN_LEVEL = 'Company admin'

export type LevelName = AccessLevel | 'Custom' | typeof COMPANY_ADMIN_LEVEL

export interface UserForm {
  displayName: string
  email: string
  jobRole: string
  lineManagerId: string
  role: string
  companyPermissions: CompanyPermission[]
}

export function levelName(role: string, permissions: unknown): LevelName {
  return role === UserRole.CUSTOMER_ADMIN
    ? COMPANY_ADMIN_LEVEL
    : getAccessLevel(permissions)
}

/** The role and ticks a chosen level stands for */
export function applyLevel(
  level: Exclude<LevelName, 'Custom'>
): Pick<UserForm, 'role' | 'companyPermissions'> {
  if (level === COMPANY_ADMIN_LEVEL) {
    return { role: UserRole.CUSTOMER_ADMIN, companyPermissions: [] }
  }
  return {
    role: UserRole.CUSTOMER_USER,
    companyPermissions: [...ACCESS_LEVELS[level]]
  }
}

/** Ticks or unticks one box, taking along whatever depends on it */
export function togglePermission(
  current: readonly CompanyPermission[],
  permission: CompanyPermission,
  checked: boolean
): CompanyPermission[] {
  if (checked) return normaliseCompanyPermissions([...current, permission])
  return current.filter(
    (held) =>
      held !== permission &&
      !normaliseCompanyPermissions([held]).includes(permission)
  )
}

/** Only what changed, so an untouched access level is never sent */
export function buildUserPatch(
  user: CompanyUser,
  form: UserForm
): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  if (form.displayName.trim() !== user.displayName) {
    patch.displayName = form.displayName
  }
  if (form.jobRole.trim() !== (user.jobRole ?? '')) {
    patch.jobRole = form.jobRole
  }
  if (form.lineManagerId !== (user.lineManagerId ?? '')) {
    patch.lineManagerId = form.lineManagerId || null
  }
  if (form.role !== user.role) patch.role = form.role
  const before = normaliseCompanyPermissions(user.companyPermissions).join()
  if (form.companyPermissions.join() !== before) {
    patch.companyPermissions = form.companyPermissions
  }
  return patch
}

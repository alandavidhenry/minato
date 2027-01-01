// Who may create or change which users within one company. The caller has
// already checked 'users:manage' and that the target is in the same company.
import {
  getEffectivePermissions,
  isCompanyPermissionList,
  normaliseCompanyPermissions,
  type CompanyPermission
} from '@/types/company-permissions'
import { CUSTOMER_ROLES, isUserRole, UserRole } from '@/types/rbac'

export interface UserActor {
  id: string
  isCompanyAdmin: boolean
  permissions: readonly CompanyPermission[]
}

export interface UserTarget {
  id: string
  role: string
  companyPermissions: unknown
}

/** Access changes only. Leave a field out when it is not being changed. */
export interface UserChange {
  role?: unknown
  companyPermissions?: unknown
  deactivated?: boolean
}

const COMPANY_ADMIN_ONLY = 'Only a company admin can do this'

function isCustomerRole(role: unknown): role is UserRole {
  return (
    typeof role === 'string' &&
    isUserRole(role) &&
    CUSTOMER_ROLES.includes(role)
  )
}

/** Why the change is refused, or null when it is allowed. `target` is null for a new user. */
export function checkUserChange(
  actor: UserActor,
  target: UserTarget | null,
  change: UserChange
): string | null {
  const holds = (permission: CompanyPermission) =>
    actor.permissions.includes(permission)

  if (target) {
    if (!isCustomerRole(target.role)) return 'Invalid role'
    if (target.role === UserRole.CUSTOMER_ADMIN && !actor.isCompanyAdmin) {
      return COMPANY_ADMIN_ONLY
    }
    const held = getEffectivePermissions({
      roles: [target.role],
      companyPermissions: target.companyPermissions
    })
    if (!held.every(holds)) return 'This person has access that you do not have'

    const changesAccess =
      change.role !== undefined ||
      change.companyPermissions !== undefined ||
      change.deactivated !== undefined
    if (target.id === actor.id && changesAccess) {
      return 'You cannot change your own access'
    }
  }

  if (change.role !== undefined) {
    if (!isCustomerRole(change.role)) return 'Invalid role'
    if (change.role === UserRole.CUSTOMER_ADMIN && !actor.isCompanyAdmin) {
      return COMPANY_ADMIN_ONLY
    }
  }

  if (change.companyPermissions !== undefined) {
    if (!isCompanyPermissionList(change.companyPermissions)) {
      return 'Invalid access'
    }
    if (!normaliseCompanyPermissions(change.companyPermissions).every(holds)) {
      return 'You cannot give access that you do not have'
    }
  }

  return null
}

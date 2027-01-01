import { describe, expect, it } from 'vitest'

import { checkUserChange, type UserActor } from '@/lib/company-user-rules'
import type { CompanyPermission } from '@/types/company-permissions'
import { UserRole } from '@/types/rbac'

const admin: UserActor = {
  id: 'admin',
  isCompanyAdmin: true,
  permissions: [
    'ra:edit',
    'ra:approve',
    'completions:view',
    'files:view',
    'files:manage',
    'users:manage'
  ]
}
const manager: UserActor = {
  id: 'manager',
  isCompanyAdmin: false,
  permissions: ['ra:edit', 'files:view', 'users:manage']
}

function user(
  id: string,
  companyPermissions: CompanyPermission[] = [],
  role: string = UserRole.CUSTOMER_USER
) {
  return { id, role, companyPermissions }
}

describe('checkUserChange', () => {
  it('lets a company admin create users and other company admins', () => {
    expect(
      checkUserChange(admin, null, { companyPermissions: ['users:manage'] })
    ).toBeNull()
    expect(
      checkUserChange(admin, null, { role: UserRole.CUSTOMER_ADMIN })
    ).toBeNull()
  })

  it('never lets anyone in a company hand out the owner role', () => {
    expect(
      checkUserChange(admin, null, { role: UserRole.PLATFORM_ADMIN })
    ).toBe('Invalid role')
    expect(checkUserChange(admin, user('u'), { role: 'Tenant Admin' })).toBe(
      'Invalid role'
    )
  })

  it('refuses access the person lacks themselves', () => {
    expect(
      checkUserChange(manager, null, { companyPermissions: ['ra:edit'] })
    ).toBeNull()
    expect(
      checkUserChange(manager, null, { companyPermissions: ['ra:approve'] })
    ).toBe('You cannot give access that you do not have')
    // files:manage is not held, and nor is it hidden by the implied files:view
    expect(
      checkUserChange(manager, user('u'), {
        companyPermissions: ['files:manage']
      })
    ).toBe('You cannot give access that you do not have')
  })

  it('refuses unknown permissions', () => {
    expect(
      checkUserChange(admin, null, { companyPermissions: ['everything'] })
    ).toBe('Invalid access')
    expect(
      checkUserChange(admin, null, { companyPermissions: 'ra:edit' })
    ).toBe('Invalid access')
  })

  it('keeps company admins out of reach of everyone but company admins', () => {
    const target = user('boss', [], UserRole.CUSTOMER_ADMIN)
    const refusal = 'Only a company admin can do this'
    expect(checkUserChange(manager, target, { deactivated: true })).toBe(
      refusal
    )
    expect(checkUserChange(manager, target, {})).toBe(refusal)
    expect(
      checkUserChange(manager, null, { role: UserRole.CUSTOMER_ADMIN })
    ).toBe(refusal)
    expect(checkUserChange(admin, target, { deactivated: true })).toBeNull()
  })

  it('stops a manager changing someone with more access than they have', () => {
    expect(
      checkUserChange(manager, user('u', ['completions:view']), {
        deactivated: true
      })
    ).toBe('This person has access that you do not have')
    expect(
      checkUserChange(manager, user('u', ['files:view']), { deactivated: true })
    ).toBeNull()
  })

  it('stops people changing their own access, but not their other details', () => {
    const self = user('manager', ['ra:edit', 'files:view', 'users:manage'])
    const refusal = 'You cannot change your own access'
    expect(checkUserChange(manager, self, { companyPermissions: [] })).toBe(
      refusal
    )
    expect(checkUserChange(manager, self, { deactivated: true })).toBe(refusal)
    expect(checkUserChange(manager, self, {})).toBeNull()
    expect(
      checkUserChange(admin, user('admin', [], UserRole.CUSTOMER_ADMIN), {
        role: UserRole.CUSTOMER_USER
      })
    ).toBe(refusal)
  })

  it('never lets a company change an account that is not a customer account', () => {
    expect(
      checkUserChange(admin, user('o', [], UserRole.PLATFORM_ADMIN), {
        deactivated: true
      })
    ).toBe('Invalid role')
  })
})

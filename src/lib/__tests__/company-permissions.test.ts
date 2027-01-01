import { describe, expect, it } from 'vitest'

import {
  ACCESS_LEVELS,
  COMPANY_PERMISSIONS,
  getAccessLevel,
  getEffectivePermissions,
  isCompanyPermissionList,
  normaliseCompanyPermissions
} from '@/types/company-permissions'
import { UserRole } from '@/types/rbac'

describe('normaliseCompanyPermissions', () => {
  it('drops unknown and repeated values and fixes the order', () => {
    expect(
      normaliseCompanyPermissions(['files:view', 'x', 'ra:edit', 'files:view'])
    ).toEqual(['ra:edit', 'files:view'])
  })

  it('adds what a permission depends on', () => {
    expect(normaliseCompanyPermissions(['ra:approve'])).toEqual([
      'ra:edit',
      'ra:approve'
    ])
    expect(normaliseCompanyPermissions(['files:manage'])).toEqual([
      'files:view',
      'files:manage'
    ])
  })

  it.each([null, undefined, 'ra:edit', {}])('treats %j as none', (value) => {
    expect(normaliseCompanyPermissions(value)).toEqual([])
  })
})

describe('getAccessLevel', () => {
  it('names each preset, whatever the order', () => {
    expect(getAccessLevel([])).toBe('Worker')
    expect(getAccessLevel([...ACCESS_LEVELS.Supervisor].reverse())).toBe(
      'Supervisor'
    )
    expect(getAccessLevel(ACCESS_LEVELS.Manager)).toBe('Manager')
  })

  it('calls anything else Custom', () => {
    expect(getAccessLevel(COMPANY_PERMISSIONS)).toBe('Custom')
    expect(getAccessLevel(['files:view'])).toBe('Custom')
  })
})

describe('getEffectivePermissions', () => {
  it('gives admins everything and users only their ticks', () => {
    for (const role of [UserRole.CUSTOMER_ADMIN, UserRole.PLATFORM_ADMIN]) {
      expect(getEffectivePermissions({ roles: [role] })).toEqual(
        COMPANY_PERMISSIONS
      )
    }
    expect(
      getEffectivePermissions({
        roles: [UserRole.CUSTOMER_USER],
        companyPermissions: ['files:view']
      })
    ).toEqual(['files:view'])
    expect(
      getEffectivePermissions({ roles: [UserRole.CUSTOMER_USER] })
    ).toEqual([])
  })

  it('gives an unknown role nothing', () => {
    expect(
      getEffectivePermissions({
        roles: ['Tenant Staff' as UserRole],
        companyPermissions: ['files:view']
      })
    ).toEqual([])
  })
})

describe('isCompanyPermissionList', () => {
  it('rejects anything unknown', () => {
    expect(isCompanyPermissionList(['ra:edit'])).toBe(true)
    expect(isCompanyPermissionList([])).toBe(true)
    expect(isCompanyPermissionList(['ra:edit', 'admin'])).toBe(false)
    expect(isCompanyPermissionList('ra:edit')).toBe(false)
  })
})

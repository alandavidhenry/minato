import { describe, expect, it } from 'vitest'

import {
  ACCESS_LEVELS,
  COMPANY_PERMISSIONS,
  type CompanyPermission
} from '@/types/company-permissions'

import { buildNavGroups, type NavAccess } from '../app-sidebar'

function hrefs(
  access: Partial<Omit<NavAccess, 'can'>>,
  held: readonly CompanyPermission[] = []
) {
  return buildNavGroups({
    isAdmin: false,
    isCustomer: false,
    isCompanyAdmin: false,
    workspaceName: null,
    ...access,
    can: (permission) => held.includes(permission)
  }).flatMap((group) => group.items.map((item) => item.href))
}

describe('buildNavGroups', () => {
  it('shows a worker only their own documents', () => {
    expect(hrefs({ isCustomer: true })).toEqual([
      '/customer/documents',
      '/customer/completions'
    ])
  })

  it('adds company pages a supervisor may open', () => {
    const links = hrefs({ isCustomer: true }, ACCESS_LEVELS.Supervisor)
    expect(links[0]).toBe('/customer/admin/risk-assessments')
    expect(links).toContain('/customer/admin/completions')
    expect(links).toContain('/customer/files')
    expect(links).not.toContain('/customer/admin/templates')
    expect(links).not.toContain('/customer/admin/users')
  })

  it('shows a customer admin every company page and no owner page', () => {
    const links = hrefs(
      { isCustomer: true, isCompanyAdmin: true },
      COMPANY_PERMISSIONS
    )
    expect(links).toContain('/customer/admin/templates')
    expect(links).toContain('/customer/admin/users')
    expect(links.some((href) => href.startsWith('/admin'))).toBe(false)
  })

  it('shows an owner the company they opened, but no signing pages', () => {
    const groups = buildNavGroups({
      isAdmin: true,
      isCustomer: false,
      isCompanyAdmin: true,
      workspaceName: 'Acme',
      can: () => true
    })
    expect(groups[0].label).toBe('Acme')
    const links = groups.flatMap((group) => group.items.map((i) => i.href))
    expect(links).toContain('/admin')
    expect(links).not.toContain('/customer/documents')
  })

  it('shows an owner no company pages until one is open', () => {
    expect(
      hrefs({ isAdmin: true }).some((href) => href.startsWith('/customer'))
    ).toBe(false)
  })
})

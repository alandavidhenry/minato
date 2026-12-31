import { beforeEach, describe, expect, it, vi } from 'vitest'

import { requireFileScope } from '../file-scope'

const { mockGetServerSession, mockGetCompany } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
  mockGetCompany: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: mockGetCompany
}))

async function scopeFor(user: Record<string, unknown> | null) {
  mockGetServerSession.mockResolvedValue(user && { user })
  const result = await requireFileScope()
  return result.response ? result.response.status : result.scope
}

const worker = { roles: ['Customer User'], customerCompanyId: 'c1' }

beforeEach(() => {
  vi.clearAllMocks()
  mockGetCompany.mockResolvedValue({ id: 'c1', folderPath: 'acme-1' })
})

describe('requireFileScope', () => {
  it('gives an owner the whole library', async () => {
    expect(await scopeFor({ roles: ['Platform Admin'] })).toEqual({
      root: null,
      canRead: true,
      canWrite: true
    })
  })

  it('confines a customer admin to their company folder', async () => {
    expect(await scopeFor({ ...worker, roles: ['Customer Admin'] })).toEqual({
      root: 'acme-1',
      canRead: true,
      canWrite: true
    })
    expect(mockGetCompany).toHaveBeenCalledWith('c1')
  })

  it('follows the ticks for a customer user', async () => {
    expect(await scopeFor(worker)).toBe(403)
    expect(
      await scopeFor({ ...worker, companyPermissions: ['files:view'] })
    ).toMatchObject({ root: 'acme-1', canWrite: false })
    expect(
      await scopeFor({ ...worker, companyPermissions: ['files:manage'] })
    ).toMatchObject({ root: 'acme-1', canWrite: true })
  })

  it('refuses a customer with no company or no folder', async () => {
    const admin = { roles: ['Customer Admin'] }
    expect(await scopeFor({ ...admin, customerCompanyId: null })).toBe(403)
    mockGetCompany.mockResolvedValue({ id: 'c1', folderPath: null })
    expect(await scopeFor({ ...admin, customerCompanyId: 'c1' })).toBe(403)
  })

  it('returns 401 when signed out', async () => {
    expect(await scopeFor(null)).toBe(401)
  })
})

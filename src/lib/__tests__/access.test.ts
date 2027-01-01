import { beforeEach, describe, expect, it, vi } from 'vitest'

import { requireCompany, requireOwner, requireSigner } from '../access'

const { mockGetServerSession, mockCookieGet } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
  mockCookieGet: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: mockCookieGet })
}))

function signIn(role: string, extra: Record<string, unknown> = {}) {
  mockGetServerSession.mockResolvedValue({
    user: { id: 'u1', roles: [role], customerCompanyId: 'c1', ...extra }
  })
}

async function status(result: Promise<{ response: Response | null }>) {
  return (await result).response?.status ?? 200
}

beforeEach(() => {
  vi.clearAllMocks()
  mockCookieGet.mockReturnValue(undefined)
})

describe('requireOwner', () => {
  it('lets in owner admins only', async () => {
    signIn('Platform Admin')
    expect(await status(requireOwner())).toBe(200)
    for (const role of ['Customer Admin', 'Customer User', 'Tenant Admin']) {
      signIn(role)
      expect(await status(requireOwner())).toBe(403)
    }
    mockGetServerSession.mockResolvedValue(null)
    expect(await status(requireOwner())).toBe(403)
  })
})

describe('requireCompany', () => {
  it('uses the company from the session', async () => {
    signIn('Customer Admin')
    expect(await requireCompany('admin')).toMatchObject({
      response: null,
      companyId: 'c1',
      isSupport: false,
      isCompanyAdmin: true
    })
  })

  it('ignores a workspace cookie set by a customer', async () => {
    mockCookieGet.mockReturnValue({ value: 'c2' })
    signIn('Customer Admin')
    expect(await requireCompany('admin')).toMatchObject({ companyId: 'c1' })
  })

  it('lets a user in only with the right tick', async () => {
    signIn('Customer User', { companyPermissions: ['files:view'] })
    expect(await status(requireCompany('files:view'))).toBe(200)
    expect(await status(requireCompany('files:manage'))).toBe(403)
    expect(await status(requireCompany('admin'))).toBe(403)
    expect(await status(requireCompany('member'))).toBe(200)
  })

  it('refuses customers with no company', async () => {
    signIn('Customer Admin', { customerCompanyId: null })
    expect(await status(requireCompany('admin'))).toBe(403)
  })

  it('lets an owner in only for the company they opened', async () => {
    signIn('Platform Admin', { customerCompanyId: null })
    expect(await status(requireCompany('admin'))).toBe(403)
    mockCookieGet.mockReturnValue({ value: 'c2' })
    expect(await requireCompany('files:manage')).toMatchObject({
      companyId: 'c2',
      isSupport: true,
      isCompanyAdmin: true
    })
  })

  it('refuses signed-out visitors and unknown roles', async () => {
    mockGetServerSession.mockResolvedValue(null)
    expect(await status(requireCompany('member'))).toBe(403)
    signIn('Tenant Staff')
    expect(await status(requireCompany('member'))).toBe(403)
  })
})

describe('requireSigner', () => {
  it('lets customers sign for themselves', async () => {
    signIn('Customer User')
    expect(await requireSigner()).toMatchObject({
      response: null,
      companyId: 'c1'
    })
  })

  it('refuses an owner admin even with a company open', async () => {
    mockCookieGet.mockReturnValue({ value: 'c1' })
    signIn('Platform Admin')
    expect(await status(requireSigner())).toBe(403)
  })
})

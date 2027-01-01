import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DELETE, GET, POST } from '../admin/workspace/route'

const { mockGetServerSession, mockCookies, mockGetCompany, mockLogActivity } =
  vi.hoisted(() => ({
    mockGetServerSession: vi.fn(),
    mockCookies: { get: vi.fn(), set: vi.fn(), delete: vi.fn() },
    mockGetCompany: vi.fn(),
    mockLogActivity: vi.fn()
  }))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))
vi.mock('next/headers', () => ({ cookies: async () => mockCookies }))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: mockGetCompany
}))
vi.mock('@/lib/activity-logger', () => ({
  logActivity: mockLogActivity,
  ActivityType: { SUPPORT_ACCESS: 'support_access' }
}))

const OWNER = { user: { id: 'o1', name: 'Alan', roles: ['Platform Admin'] } }

function post(body: unknown) {
  return POST(
    new NextRequest('http://localhost/api/admin/workspace', {
      method: 'POST',
      body: JSON.stringify(body)
    })
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetServerSession.mockResolvedValue(OWNER)
  mockGetCompany.mockImplementation(async (id: string) =>
    id === 'c1' ? { id: 'c1', name: 'Acme' } : null
  )
})

describe('/api/admin/workspace', () => {
  it.each(['Customer Admin', 'Customer User'])('refuses %s', async (role) => {
    mockGetServerSession.mockResolvedValue({ user: { roles: [role] } })
    for (const res of [
      await GET(),
      await post({ companyId: 'c1' }),
      await DELETE()
    ]) {
      expect(res.status).toBe(403)
    }
    expect(mockCookies.set).not.toHaveBeenCalled()
  })

  it('opens a company in an http-only cookie and logs who did it', async () => {
    const res = await post({ companyId: 'c1' })
    expect(await res.json()).toEqual({
      workspace: { companyId: 'c1', name: 'Acme' }
    })
    expect(mockCookies.set).toHaveBeenCalledWith(
      'minato_workspace',
      'c1',
      expect.objectContaining({ httpOnly: true, sameSite: 'lax' })
    )
    expect(mockLogActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'o1',
        companyId: 'c1',
        activityType: 'support_access'
      })
    )
  })

  it.each([{ companyId: 'nope' }, { companyId: 5 }, {}])(
    'returns 404 for %j',
    async (body) => {
      expect((await post(body)).status).toBe(404)
      expect(mockCookies.set).not.toHaveBeenCalled()
    }
  )

  it('reports and closes the open company', async () => {
    mockCookies.get.mockReturnValue({ value: 'c1' })
    expect((await (await GET()).json()).workspace.name).toBe('Acme')
    await DELETE()
    expect(mockCookies.delete).toHaveBeenCalledWith('minato_workspace')
  })
})

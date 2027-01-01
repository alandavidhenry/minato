import { beforeEach, describe, expect, it, vi } from 'vitest'

import { endCompanySessions, getSignInBlock } from '../session-guard'

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn() },
    session: { deleteMany: vi.fn() }
  }
}))
vi.mock('@/lib/prisma', () => ({ default: mockPrisma }))

beforeEach(() => vi.clearAllMocks())

describe('getSignInBlock', () => {
  it.each([
    [{ deactivatedAt: null, customerCompany: { status: 'active' } }, null],
    [{ deactivatedAt: null, customerCompany: null }, null],
    [
      { deactivatedAt: new Date(), customerCompany: { status: 'active' } },
      'ACCOUNT_DEACTIVATED'
    ],
    [
      { deactivatedAt: null, customerCompany: { status: 'suspended' } },
      'COMPANY_SUSPENDED'
    ]
  ])('checks %j', async (user, expected) => {
    mockPrisma.user.findUnique.mockResolvedValue(user)
    expect(await getSignInBlock('u1')).toBe(expected)
  })
})

describe('endCompanySessions', () => {
  it('ends sessions for that company only', async () => {
    await endCompanySessions('c1')
    expect(mockPrisma.session.deleteMany).toHaveBeenCalledWith({
      where: { user: { customerCompanyId: 'c1' } }
    })
  })
})

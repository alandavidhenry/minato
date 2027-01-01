import { beforeEach, describe, expect, it, vi } from 'vitest'

import { deleteAbandonedSignUps, parseSignUp, signUp } from '@/lib/sign-up'

const { db, email, mockToken } = vi.hoisted(() => ({
  db: {
    $transaction: vi.fn(),
    tenant: { findFirst: vi.fn() },
    user: { findFirst: vi.fn(), deleteMany: vi.fn() },
    customerCompany: { create: vi.fn(), findMany: vi.fn(), delete: vi.fn() },
    passwordReset: { deleteMany: vi.fn() }
  },
  email: {
    sendSignUpLink: vi.fn(),
    sendAlreadyRegistered: vi.fn(),
    sendUserInvitation: vi.fn()
  },
  mockToken: vi.fn()
}))
vi.mock('@/lib/prisma', () => ({ default: db }))
vi.mock('@/lib/email', () => email)
vi.mock('@/lib/password-reset', () => ({ createResetToken: mockToken }))

const FORM = {
  displayName: ' Sam Lee ',
  companyName: 'Acme Farms',
  email: 'Sam@Co.com',
  acceptTerms: true
}
const DETAILS = {
  displayName: 'Sam Lee',
  companyName: 'Acme Farms',
  email: 'sam@co.com'
}
const user = (overrides = {}) => ({
  email: 'sam@co.com',
  displayName: 'Sam Lee',
  deactivatedAt: null,
  accounts: [],
  ...overrides
})

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('BETTER_AUTH_URL', 'https://app.example.com')
  mockToken.mockResolvedValue('tok')
  db.tenant.findFirst.mockResolvedValue({ id: 't1' })
  db.$transaction.mockImplementation((calls: Promise<unknown>[]) =>
    Promise.all(calls)
  )
})

describe('parseSignUp', () => {
  it('tidies the form', () => {
    expect(parseSignUp(FORM)).toEqual(DETAILS)
  })

  it.each([
    ['displayName', ''],
    ['companyName', 'x'.repeat(101)],
    ['email', 'nope'],
    ['acceptTerms', 'yes']
  ])('refuses a bad %s', (field, value) => {
    expect(parseSignUp({ ...FORM, [field]: value })).toHaveProperty('error')
  })

  it('refuses something that is not a form', () => {
    expect(parseSignUp(null)).toHaveProperty('error')
  })
})

describe('signUp', () => {
  it('creates a trial company with its own folder and first admin', async () => {
    db.user.findFirst.mockResolvedValueOnce(null).mockResolvedValue(user())
    await signUp(DETAILS)

    const { data } = db.customerCompany.create.mock.calls[0][0]
    expect(data).toMatchObject({
      name: 'Acme Farms',
      plan: 'trial',
      tenantId: 't1',
      users: { create: { email: 'sam@co.com', role: 'Customer Admin' } }
    })
    expect(data.folderPath).toMatch(/^acme-farms-[0-9a-f]{8}$/)
    expect(data.termsAcceptedAt).toBeInstanceOf(Date)
    expect(email.sendSignUpLink.mock.calls[0][1]).toBe(
      'https://app.example.com/auth/reset-password?token=tok&invite=1'
    )
  })

  it('sends the link again when the first was never used', async () => {
    db.user.findFirst.mockResolvedValue(user())
    await signUp(DETAILS)
    expect(db.customerCompany.create).not.toHaveBeenCalled()
    expect(email.sendSignUpLink).toHaveBeenCalledOnce()
  })

  it.each([
    ['has a password', { accounts: [{ id: 'a' }] }],
    ['is deactivated', { deactivatedAt: new Date() }]
  ])('only tells the owner when the account %s', async (_name, overrides) => {
    db.user.findFirst.mockResolvedValue(user(overrides))
    await signUp(DETAILS)
    expect(mockToken).not.toHaveBeenCalled()
    expect(db.customerCompany.create).not.toHaveBeenCalled()
    expect(email.sendAlreadyRegistered).toHaveBeenCalledOnce()
  })

  it('copes with the same address signing up twice at once', async () => {
    db.user.findFirst.mockResolvedValueOnce(null).mockResolvedValue(user())
    db.customerCompany.create.mockRejectedValue({ code: 'P2002' })
    await signUp(DETAILS)
    expect(email.sendSignUpLink).toHaveBeenCalledOnce()
  })
})

describe('deleteAbandonedSignUps', () => {
  const NOW = new Date('2027-02-10T00:00:00Z')

  it('looks only for old, empty companies from the sign-up form', async () => {
    db.customerCompany.findMany.mockResolvedValue([])
    expect(await deleteAbandonedSignUps(NOW)).toBe(0)
    expect(db.customerCompany.findMany.mock.calls[0][0].where).toEqual({
      termsAcceptedAt: { lt: new Date('2027-02-03T00:00:00Z') },
      assignments: { none: {} },
      ownedTemplates: { none: {} },
      aiGenerations: { none: {} },
      users: { every: { accounts: { none: {} }, completions: { none: {} } } }
    })
  })

  it('carries on when one turns out to be in use', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    db.customerCompany.findMany.mockResolvedValue([
      { id: 'a', users: [{ email: 'a@co.com' }] },
      { id: 'b', users: [{ email: null }] }
    ])
    db.$transaction
      .mockRejectedValueOnce({ code: 'P2025' })
      .mockResolvedValue([])
    expect(await deleteAbandonedSignUps(NOW)).toBe(1)
    expect(db.customerCompany.delete.mock.calls[0][0].where).toEqual({
      id: 'a',
      users: { none: {} }
    })
    log.mockRestore()
  })
})

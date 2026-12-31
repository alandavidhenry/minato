import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as resendInvite } from '../customer/admin/users/[id]/invite/route'
import { PATCH as updateUser } from '../customer/admin/users/[id]/route'
import {
  GET as listUsers,
  POST as createUser
} from '../customer/admin/users/route'

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))

const { mockGetUsersByCompany } = vi.hoisted(() => ({
  mockGetUsersByCompany: vi.fn()
}))

vi.mock('@/lib/user-database', () => ({
  getUsersByCompany: mockGetUsersByCompany
}))

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn()
    },
    session: { deleteMany: vi.fn() },
    passwordReset: { deleteMany: vi.fn() },
    customerCompany: { findUnique: vi.fn() },
    $transaction: vi.fn()
  }
}))
vi.mock('@/lib/prisma', () => ({ default: mockPrisma }))

const { mockEnroll, mockLog, mockSendInvite, mockCreateToken } = vi.hoisted(
  () => ({
    mockCreateToken: vi.fn(),
    mockEnroll: vi.fn(),
    mockLog: vi.fn(),
    mockSendInvite: vi.fn()
  })
)
vi.mock('@/lib/assignments', () => ({
  enrollUserInMatchingAssignments: mockEnroll
}))
vi.mock('@/lib/activity-logger', () => ({ logActivity: mockLog }))
vi.mock('@/lib/email', () => ({ sendUserInvitation: mockSendInvite }))
vi.mock('@/lib/password-reset', () => ({ createResetToken: mockCreateToken }))

const COMPANY_ADMIN_SESSION = {
  user: {
    id: 'ca_1',
    name: 'Carol',
    roles: ['Customer Admin'],
    customerCompanyId: 'company_123'
  }
}
const NON_ADMIN_SESSION = { user: { roles: ['Customer User'] } }

function userSession(...companyPermissions: string[]) {
  return {
    user: {
      id: 'manager_1',
      name: 'Mo',
      roles: ['Customer User'],
      customerCompanyId: 'company_123',
      companyPermissions
    }
  }
}

const BASE_USER = {
  id: 'user_123',
  email: 'user@company.com',
  displayName: 'Test User',
  passwordHash: 'hash',
  role: 'Customer User',
  jobRole: 'Site Manager',
  createdAt: '2024-01-01T00:00:00.000Z',
  customerCompanyId: 'company_123'
}

const ROW = {
  id: 'user_123',
  email: 'user@company.com',
  displayName: 'Test User',
  role: 'Customer User',
  jobRole: 'Site Manager',
  lineManagerId: null,
  companyPermissions: [] as string[],
  deactivatedAt: null as Date | null,
  accounts: [] as { password: string | null }[]
}

const KIOSK_ROW = { ...ROW, email: null, lineManagerId: 'manager_1' }

function listRequest(query = '') {
  return new NextRequest(`http://localhost/api/customer/admin/users${query}`)
}

function jsonRequest(body: unknown, method = 'POST') {
  return new NextRequest('http://localhost/api/customer/admin/users', {
    method,
    body: JSON.stringify(body)
  })
}

const context = { params: Promise.resolve({ id: 'user_123' }) }
const patch = (body: unknown) => updateUser(jsonRequest(body, 'PATCH'), context)
const resend = () => resendInvite(jsonRequest({}), context)

// The target lookup, then anything else (line manager, email check)
function withTarget(row: typeof ROW | typeof KIOSK_ROW) {
  mockPrisma.user.findFirst.mockResolvedValueOnce(row)
}

beforeEach(() => {
  vi.resetAllMocks()
  process.env.BETTER_AUTH_URL = 'https://portal.example.com'
  mockGetServerSession.mockResolvedValue(COMPANY_ADMIN_SESSION)
  mockGetUsersByCompany.mockResolvedValue([])
  mockPrisma.user.findMany.mockResolvedValue([])
  mockPrisma.user.findFirst.mockResolvedValue(null)
  mockPrisma.user.create.mockResolvedValue({ id: 'new_1' })
  mockPrisma.customerCompany.findUnique.mockResolvedValue({ name: 'Acme' })
  mockCreateToken.mockResolvedValue('secrettoken')
})

describe('GET /api/customer/admin/users', () => {
  it('returns 403 when not a Customer Admin', async () => {
    mockGetServerSession.mockResolvedValue(NON_ADMIN_SESSION)
    const res = await listUsers(listRequest())
    expect(res.status).toBe(403)
  })

  it('returns 200 with users scoped to the session company', async () => {
    mockGetServerSession.mockResolvedValue(userSession('ra:approve'))
    mockGetUsersByCompany.mockResolvedValue([
      BASE_USER,
      { ...BASE_USER, id: 'gone', deactivatedAt: '2024-02-01' }
    ])
    const res = await listUsers(listRequest('?includeDeactivated=1'))
    expect(res.status).toBe(200)
    expect(mockGetUsersByCompany).toHaveBeenCalledWith('company_123')
    const body = await res.json()
    expect(body.users).toEqual([
      {
        id: 'user_123',
        displayName: 'Test User',
        role: 'Customer User',
        jobRole: 'Site Manager'
      }
    ])
  })

  it('returns the full record, without hashes, to someone who manages users', async () => {
    mockPrisma.user.findMany.mockResolvedValue([ROW])
    const res = await listUsers(listRequest())
    const record: Partial<typeof ROW> = { ...ROW }
    delete record.accounts
    expect((await res.json()).users).toEqual([
      { ...record, invitePending: true }
    ])
    expect(mockPrisma.user.findMany.mock.calls[0][0].where).toEqual({
      customerCompanyId: 'company_123',
      deactivatedAt: null
    })
  })

  it('includes deactivated users only when asked', async () => {
    await listUsers(listRequest('?includeDeactivated=1'))
    expect(mockPrisma.user.findMany.mock.calls[0][0].where).toEqual({
      customerCompanyId: 'company_123'
    })
  })
})

describe('POST /api/customer/admin/users', () => {
  const NEW_USER = { displayName: ' Sam ', email: ' Sam@Co.com ' }

  it('needs users:manage', async () => {
    mockGetServerSession.mockResolvedValue(userSession('ra:approve'))
    expect((await createUser(jsonRequest(NEW_USER))).status).toBe(403)
    expect(mockPrisma.user.create).not.toHaveBeenCalled()
  })

  it('creates in the session company, enrols and invites', async () => {
    const res = await createUser(
      jsonRequest({
        ...NEW_USER,
        jobRole: 'Driver',
        customerCompanyId: 'other',
        companyPermissions: ['files:manage']
      })
    )
    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body).toEqual({ user: { id: 'new_1' }, inviteSent: true })
    expect(mockPrisma.user.create.mock.calls[0][0].data).toMatchObject({
      displayName: 'Sam',
      email: 'sam@co.com',
      customerCompanyId: 'company_123',
      companyPermissions: ['files:view', 'files:manage']
    })
    expect(mockEnroll).toHaveBeenCalledWith('new_1', 'company_123', 'Driver')
    expect(mockCreateToken).toHaveBeenCalledWith('sam@co.com', 604_800_000)
    expect(mockSendInvite).toHaveBeenCalledWith(
      { email: 'sam@co.com', name: 'Sam' },
      'Acme',
      'https://portal.example.com/auth/reset-password?token=secrettoken&invite=1'
    )
    expect(mockLog).toHaveBeenCalled()
  })

  it('keeps the user when the invitation fails, without logging the link', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockSendInvite.mockRejectedValue(new Error('secrettoken'))
    const res = await createUser(jsonRequest(NEW_USER))
    expect(res.status).toBe(201)
    expect((await res.json()).inviteSent).toBe(false)
    expect(JSON.stringify(log.mock.calls)).not.toContain('secrettoken')
    log.mockRestore()
  })

  it.each([
    [{ email: 'sam@co.com' }],
    [{ displayName: 'x'.repeat(101) }],
    [{ displayName: 'Sam', email: 'not-an-email' }],
    [{ displayName: 'Sam' }],
    [{ displayName: 'Sam', lineManagerId: 'm', role: 'Customer Admin' }],
    [
      {
        displayName: 'Sam',
        lineManagerId: 'm',
        companyPermissions: ['files:view']
      }
    ],
    [{ ...NEW_USER, role: 'Platform Admin' }],
    [{ ...NEW_USER, companyPermissions: ['nope'] }]
  ])('rejects %j', async (body) => {
    mockPrisma.user.findFirst.mockResolvedValue({ id: 'm' })
    expect((await createUser(jsonRequest(body))).status).toBe(400)
    expect(mockPrisma.user.create).not.toHaveBeenCalled()
  })

  it('requires a line manager from the same company with an email', async () => {
    const res = await createUser(
      jsonRequest({ displayName: 'Sam', lineManagerId: 'elsewhere' })
    )
    expect(res.status).toBe(400)
    expect(mockPrisma.user.findFirst.mock.calls[0][0].where).toEqual({
      id: 'elsewhere',
      customerCompanyId: 'company_123',
      deactivatedAt: null,
      email: { not: null }
    })
  })

  it('adds a kiosk worker without an invitation', async () => {
    mockPrisma.user.findFirst.mockResolvedValue({ id: 'm' })
    const res = await createUser(
      jsonRequest({ displayName: 'Sam', lineManagerId: 'm' })
    )
    expect(res.status).toBe(201)
    expect(mockSendInvite).not.toHaveBeenCalled()
  })

  it('refuses access the actor does not hold', async () => {
    mockGetServerSession.mockResolvedValue(userSession('users:manage'))
    const res = await createUser(
      jsonRequest({ ...NEW_USER, companyPermissions: ['files:view'] })
    )
    expect(res.status).toBe(403)
  })

  it('gives a neutral 409 for an email in use', async () => {
    mockPrisma.user.findFirst.mockResolvedValue({ id: 'someone' })
    const res = await createUser(jsonRequest(NEW_USER))
    expect(res.status).toBe(409)
    expect((await res.json()).error).toBe('That email address cannot be used')
  })
})

describe('PATCH /api/customer/admin/users/[id]', () => {
  it('needs users:manage', async () => {
    mockGetServerSession.mockResolvedValue(userSession())
    expect((await patch({ displayName: 'x' })).status).toBe(403)
  })

  it.each([
    [{ email: 'new@co.com' }],
    [{ customerCompanyId: 'other' }],
    [{ deactivated: 'yes' }]
  ])('rejects %j', async (body) => {
    withTarget(ROW)
    expect((await patch(body)).status).toBe(400)
    expect(mockPrisma.user.update).not.toHaveBeenCalled()
  })

  it('treats another company user as missing', async () => {
    const res = await patch({ displayName: 'x' })
    expect(res.status).toBe(404)
    expect(mockPrisma.user.findFirst.mock.calls[0][0].where).toEqual({
      id: 'user_123',
      customerCompanyId: 'company_123'
    })
  })

  it('stops a non-admin changing a company admin', async () => {
    mockGetServerSession.mockResolvedValue(userSession('users:manage'))
    withTarget({ ...ROW, role: 'Customer Admin' })
    expect((await patch({ displayName: 'x' })).status).toBe(403)
    expect(mockPrisma.user.update).not.toHaveBeenCalled()
  })

  it.each([
    [{ role: 'Customer Admin' }],
    [{ companyPermissions: ['files:view'] }]
  ])('gives no access to someone without an email: %j', async (body) => {
    withTarget(KIOSK_ROW)
    expect((await patch(body)).status).toBe(400)
    expect(mockPrisma.user.update).not.toHaveBeenCalled()
  })

  it('signs a deactivated user out and drops their reset link', async () => {
    withTarget(ROW)
    expect((await patch({ deactivated: true })).status).toBe(200)
    expect(mockPrisma.$transaction).toHaveBeenCalledOnce()
    expect(mockPrisma.user.update.mock.calls[0][0].data.deactivatedAt).toEqual(
      expect.any(Date)
    )
    expect(mockPrisma.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user_123' }
    })
    expect(mockPrisma.passwordReset.deleteMany).toHaveBeenCalledWith({
      where: { email: 'user@company.com' }
    })
    expect(mockLog).toHaveBeenCalledWith(
      expect.objectContaining({ activityType: 'user_deactivated' })
    )
  })

  it('keeps a line manager until their kiosk workers have another one', async () => {
    withTarget(ROW)
    mockPrisma.user.findMany.mockResolvedValue([{ displayName: 'Jo' }])
    const res = await patch({ deactivated: true })
    expect(res.status).toBe(409)
    expect((await res.json()).error).toContain('Jo')
    expect(mockPrisma.user.update).not.toHaveBeenCalled()
  })

  it('reactivates and enrols again', async () => {
    withTarget({ ...ROW, deactivatedAt: new Date() })
    expect((await patch({ deactivated: false })).status).toBe(200)
    expect(mockPrisma.user.update.mock.calls[0][0].data).toEqual({
      deactivatedAt: null
    })
    expect(mockEnroll).toHaveBeenCalledWith(
      'user_123',
      'company_123',
      'Site Manager'
    )
  })

  it('enrols on a changed job role only', async () => {
    withTarget(ROW)
    await patch({ jobRole: 'Site Manager' })
    expect(mockEnroll).not.toHaveBeenCalled()
    withTarget(ROW)
    await patch({ jobRole: 'Driver' })
    expect(mockEnroll).toHaveBeenCalledWith('user_123', 'company_123', 'Driver')
  })
})

describe('POST /api/customer/admin/users/[id]/invite', () => {
  it('resends a pending invitation without returning the link', async () => {
    withTarget(ROW)
    const res = await resend()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true })
    expect(mockSendInvite).toHaveBeenCalledOnce()
  })

  it.each([
    ['has a password', { ...ROW, accounts: [{ password: 'h' }] }],
    ['is deactivated', { ...ROW, deactivatedAt: new Date() }],
    ['has no email', KIOSK_ROW]
  ])('returns 409 when the person %s', async (_name, row) => {
    withTarget(row)
    expect((await resend()).status).toBe(409)
    expect(mockSendInvite).not.toHaveBeenCalled()
  })

  it('returns 404 for another company user', async () => {
    expect((await resend()).status).toBe(404)
  })
})

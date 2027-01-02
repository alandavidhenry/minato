import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getSecondApproval,
  notifyApprovers,
  notifySentBack,
  setSecondApproval
} from '../second-approval'

const { db, mail } = vi.hoisted(() => ({
  db: {
    user: { findMany: vi.fn(), findFirst: vi.fn() },
    customerCompany: { findUnique: vi.fn(), update: vi.fn() }
  },
  mail: { request: vi.fn(), returned: vi.fn() }
}))
vi.mock('../prisma', () => ({ default: db }))
vi.mock('../email', () => ({
  sendApprovalRequest: mail.request,
  sendApprovalReturned: mail.returned
}))

const user = (id: string, role: string, companyPermissions: string[] = []) => ({
  id,
  displayName: id,
  email: `${id}@example.com`,
  role,
  companyPermissions
})
const ADMIN = user('admin', 'Customer Admin')
const MANAGER = user('manager', 'Customer User', ['ra:edit', 'ra:approve'])
const SUPERVISOR = user('supervisor', 'Customer User', ['ra:edit'])

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('BETTER_AUTH_URL', 'https://app.example.com')
  db.user.findMany.mockResolvedValue([ADMIN, MANAGER, SUPERVISOR])
})

describe('the setting', () => {
  it('counts admins and anyone else who may approve', async () => {
    db.customerCompany.findUnique.mockResolvedValue({
      requireSecondApproval: true
    })
    expect(await getSecondApproval('c1')).toEqual({
      enabled: true,
      approvers: 2
    })
    expect(db.user.findMany.mock.calls[0][0].where).toMatchObject({
      customerCompanyId: 'c1',
      deactivatedAt: null
    })
  })

  it('cannot be turned on with one approver, but can be turned off', async () => {
    db.user.findMany.mockResolvedValue([ADMIN, SUPERVISOR])
    expect(await setSecondApproval('c1', true)).toBe(false)
    expect(db.customerCompany.update).not.toHaveBeenCalled()
    expect(await setSecondApproval('c1', false)).toBe(true)
  })

  it('is saved for this company', async () => {
    expect(await setSecondApproval('c1', true)).toBe(true)
    expect(db.customerCompany.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { requireSecondApproval: true }
    })
  })
})

describe('emails', () => {
  const RA = { id: 'ra1', title: 'Ladders' }
  const LINK = 'https://app.example.com/customer/admin/risk-assessments/ra1'

  it('asks every approver except the sender', async () => {
    notifyApprovers('c1', RA, { id: 'admin', name: 'Admin' })
    await vi.waitFor(() => expect(mail.request).toHaveBeenCalled())
    const [recipients, ...rest] = mail.request.mock.calls[0]
    expect(recipients.map((r: { id: string }) => r.id)).toEqual(['manager'])
    expect(rest).toEqual(['Ladders', 'Admin', LINK])
  })

  it('tells the sender why it came back', async () => {
    db.user.findFirst.mockResolvedValue(SUPERVISOR)
    notifySentBack('c1', RA, 'supervisor', { by: 'Admin', comment: 'Add LPG' })
    await vi.waitFor(() => expect(mail.returned).toHaveBeenCalled())
    expect(mail.returned).toHaveBeenCalledWith(
      { email: 'supervisor@example.com', name: 'supervisor' },
      'Ladders',
      'Admin',
      'Add LPG',
      LINK
    )
  })

  it('never fails the request', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    db.user.findMany.mockRejectedValue(new Error('down'))
    notifyApprovers('c1', RA, { id: 'admin', name: 'Admin' })
    await vi.waitFor(() => expect(log).toHaveBeenCalled())
  })
})

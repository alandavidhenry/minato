import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as approve } from '../customer/admin/risk-assessments/[id]/approve/route'
import { POST as sendBack } from '../customer/admin/risk-assessments/[id]/send-back/route'
import { POST as submit } from '../customer/admin/risk-assessments/[id]/submit/route'
import { GET, PATCH } from '../customer/admin/settings/second-approval/route'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  workspace: vi.fn(),
  submit: vi.fn(),
  approve: vi.fn(),
  giveBack: vi.fn(),
  askApprovers: vi.fn(),
  tellSender: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  assign: vi.fn(),
  notify: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mocks.session }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: mocks.workspace })
}))
vi.mock('@/lib/company-risk-assessments', () => ({
  submitCompanyRiskAssessment: mocks.submit,
  approveCompanyRiskAssessment: mocks.approve,
  returnCompanyRiskAssessment: mocks.giveBack
}))
vi.mock('@/lib/second-approval', () => ({
  MIN_APPROVERS: 2,
  notifyApprovers: mocks.askApprovers,
  notifySentBack: mocks.tellSender,
  getSecondApproval: mocks.get,
  setSecondApproval: mocks.set
}))
vi.mock('@/lib/assignments', () => ({
  createAssignmentsForNewVersion: mocks.assign
}))
vi.mock('@/lib/version-notifications', () => ({
  notifyNewVersionAssignments: mocks.notify
}))

const UPDATED_AT = '2027-01-01T00:00:00.000Z'
const params = { params: Promise.resolve({ id: 'ra1' }) }

function signIn(role: string, companyPermissions: string[] = []) {
  mocks.session.mockResolvedValue({
    user: {
      id: 'u1',
      name: 'Sam Lee',
      roles: [role],
      customerCompanyId: 'c1',
      companyPermissions
    }
  })
}
const request = (body: unknown, method = 'POST') =>
  new NextRequest('http://localhost/x', { method, body: JSON.stringify(body) })
const body = { updatedAt: UPDATED_AT }

beforeEach(() => {
  vi.resetAllMocks()
  signIn('Customer Admin')
})

describe('submit', () => {
  it('lets anyone who edits send it, as themselves', async () => {
    signIn('Customer User', ['ra:edit'])
    mocks.submit.mockResolvedValue({ ok: true, title: 'Ladders' })
    const res = await submit(
      request({ ...body, assessor: { id: 'x' }, changeReason: ' New ' }),
      params
    )
    expect(res.status).toBe(200)
    expect(mocks.submit).toHaveBeenCalledWith('ra1', 'c1', {
      assessor: { id: 'u1', name: 'Sam Lee' },
      expectedUpdatedAt: UPDATED_AT,
      changeReason: 'New'
    })
    expect(mocks.askApprovers).toHaveBeenCalledWith(
      'c1',
      { id: 'ra1', title: 'Ladders' },
      { id: 'u1', name: 'Sam Lee' }
    )
  })

  it('says what is missing, and emails nobody', async () => {
    const issues = [{ code: 'no-hazards' }]
    mocks.submit.mockResolvedValue({ ok: false, reason: 'incomplete', issues })
    const res = await submit(request(body), params)
    expect(res.status).toBe(422)
    expect((await res.json()).issues).toEqual(issues)
    expect(mocks.askApprovers).not.toHaveBeenCalled()
  })
})

describe('approve', () => {
  it('needs permission to approve', async () => {
    signIn('Customer User', ['ra:edit'])
    expect((await approve(request(body), params)).status).toBe(403)
    expect(mocks.approve).not.toHaveBeenCalled()
  })

  it('asks workers to sign a new version', async () => {
    mocks.approve.mockResolvedValue({
      ok: true,
      title: 'Ladders',
      version: 2,
      isNewVersion: true
    })
    mocks.assign.mockResolvedValue([{ id: 'a1' }])
    const res = await approve(request(body), params)
    expect(await res.json()).toEqual({ version: 2, assignmentsCreated: 1 })
    expect(mocks.assign).toHaveBeenCalledWith('ra1', 2)
  })

  it.each([
    ['own-submission', 403],
    ['not-submitted', 409],
    ['conflict', 409]
  ])('answers %s with %i', async (reason, status) => {
    mocks.approve.mockResolvedValue({ ok: false, reason })
    expect((await approve(request(body), params)).status).toBe(status)
  })
})

describe('owner admins in a company for support', () => {
  it('can neither send nor approve', async () => {
    signIn('Platform Admin')
    mocks.workspace.mockReturnValue({ value: 'c1' })
    expect((await submit(request(body), params)).status).toBe(403)
    expect((await approve(request(body), params)).status).toBe(403)
    expect(mocks.submit).not.toHaveBeenCalled()
    expect(mocks.approve).not.toHaveBeenCalled()
  })
})

describe('send back', () => {
  it('tells the sender what to change', async () => {
    mocks.giveBack.mockResolvedValue({
      ok: true,
      title: 'Ladders',
      submittedById: 'u9'
    })
    const res = await sendBack(
      request({ ...body, comment: ' Add LPG ' }),
      params
    )
    expect(res.status).toBe(200)
    expect(mocks.tellSender).toHaveBeenCalledWith(
      'c1',
      { id: 'ra1', title: 'Ladders' },
      'u9',
      { by: 'Sam Lee', comment: 'Add LPG' }
    )
  })

  it('lets someone who only edits take back their own, but not comment', async () => {
    signIn('Customer User', ['ra:edit'])
    mocks.giveBack.mockResolvedValue({
      ok: true,
      title: 'Ladders',
      submittedById: 'u1'
    })
    expect((await sendBack(request(body), params)).status).toBe(200)
    expect(mocks.tellSender).not.toHaveBeenCalled()
    expect(
      (await sendBack(request({ ...body, comment: 'No' }), params)).status
    ).toBe(403)
  })
})

describe('the company setting', () => {
  it('is for Customer Admins', async () => {
    signIn('Customer User', ['ra:edit', 'ra:approve'])
    expect((await GET()).status).toBe(403)
    expect((await PATCH(request({ enabled: false }, 'PATCH'))).status).toBe(403)
    expect(mocks.set).not.toHaveBeenCalled()
  })

  it('is saved for their own company', async () => {
    mocks.set.mockResolvedValue(true)
    const res = await PATCH(
      request({ enabled: true, companyId: 'c2' }, 'PATCH')
    )
    expect(res.status).toBe(200)
    expect(mocks.set).toHaveBeenCalledWith('c1', true)
  })

  it('explains when there are too few approvers', async () => {
    mocks.set.mockResolvedValue(false)
    const res = await PATCH(request({ enabled: true }, 'PATCH'))
    expect(res.status).toBe(409)
    expect((await res.json()).error).toContain('at least 2 people')
  })

  it('refuses anything but true or false', async () => {
    expect((await PATCH(request({ enabled: 'yes' }, 'PATCH'))).status).toBe(400)
  })
})

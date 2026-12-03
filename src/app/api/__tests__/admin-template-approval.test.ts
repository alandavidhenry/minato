import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PATCH as reviewersPATCH } from '../admin/settings/template-reviewers/route'
import { POST as approvePOST } from '../admin/templates/[id]/approve/route'
import { POST as publishPOST } from '../admin/templates/[id]/publish-version/route'

vi.mock('@/lib/auth', () => ({ authOptions: {} }))

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('next-auth', () => ({ getServerSession: mockGetServerSession }))

const {
  mockGetDocumentTemplateById,
  mockApprove,
  mockNotify,
  mockAreEligible,
  mockSubmit,
  mockAreStaffAdmins,
  mockSetReviewers
} = vi.hoisted(() => ({
  mockGetDocumentTemplateById: vi.fn(),
  mockApprove: vi.fn(),
  mockNotify: vi.fn(),
  mockAreEligible: vi.fn(),
  mockSubmit: vi.fn(),
  mockAreStaffAdmins: vi.fn(),
  mockSetReviewers: vi.fn()
}))
vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: mockGetDocumentTemplateById
}))
vi.mock('@/lib/template-approvals', () => ({
  approveTemplateChange: mockApprove,
  notifyNewVersionAssignments: mockNotify,
  areEligibleReviewers: mockAreEligible,
  submitVersionChange: mockSubmit,
  areStaffAdmins: mockAreStaffAdmins,
  setTemplateReviewerIds: mockSetReviewers,
  listReviewerCandidates: vi.fn()
}))

const ADMIN_SESSION = { user: { id: 'admin_1', roles: ['Tenant Admin'] } }
const CUSTOMER_SESSION = { user: { id: 'cust_1', roles: ['Customer Admin'] } }
const params = (id: string) => ({ params: Promise.resolve({ id }) })

function jsonRequest(url: string, method: string, body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
  mockAreEligible.mockResolvedValue(true)
  mockAreStaffAdmins.mockResolvedValue(true)
  mockSetReviewers.mockResolvedValue(true)
  mockNotify.mockResolvedValue(undefined)
})

describe('POST /api/admin/templates/[id]/approve', () => {
  const url = 'http://localhost/api/admin/templates/tpl_1/approve'

  it('returns 403 for non-admins', async () => {
    mockGetServerSession.mockResolvedValue(CUSTOMER_SESSION)
    const res = await approvePOST(jsonRequest(url, 'POST'), params('tpl_1'))
    expect(res.status).toBe(403)
    expect(mockApprove).not.toHaveBeenCalled()
  })

  it.each([
    ['not-found', 404],
    ['not-pending', 409],
    ['not-reviewer', 403],
    ['self-approval', 403],
    ['publish-failed', 500]
  ] as const)('maps %s to %i', async (reason, status) => {
    mockApprove.mockResolvedValue({ ok: false, reason })
    const res = await approvePOST(jsonRequest(url, 'POST'), params('tpl_1'))
    expect(res.status).toBe(status)
    expect(mockApprove).toHaveBeenCalledWith('tpl_1', 'admin_1')
  })

  it('approves and reports the new version and assignment count', async () => {
    mockApprove.mockResolvedValue({
      ok: true,
      kind: 'new-version',
      newVersion: 4,
      assignments: [{ id: 'a1' }, { id: 'a2' }]
    })
    mockGetDocumentTemplateById.mockResolvedValue({ title: 'Fire Safety' })
    const res = await approvePOST(jsonRequest(url, 'POST'), params('tpl_1'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      approved: true,
      kind: 'new-version',
      newVersion: 4,
      assignmentsCreated: 2
    })
    expect(mockNotify).toHaveBeenCalledWith('Fire Safety', [
      { id: 'a1' },
      { id: 'a2' }
    ])
  })

  it('does not send notifications for a first publish with no assignments', async () => {
    mockApprove.mockResolvedValue({
      ok: true,
      kind: 'create',
      newVersion: null,
      assignments: []
    })
    const res = await approvePOST(jsonRequest(url, 'POST'), params('tpl_1'))
    expect(res.status).toBe(200)
    expect(mockNotify).not.toHaveBeenCalled()
  })
})

describe('POST /api/admin/templates/[id]/publish-version (tenant template)', () => {
  const url = 'http://localhost/api/admin/templates/tpl_1/publish-version'
  const body = {
    changeReason: 'Update hazards',
    title: 'Fire Safety',
    reviewerIds: ['rev_1']
  }

  beforeEach(() => {
    mockGetDocumentTemplateById.mockResolvedValue({
      id: 'tpl_1',
      version: 2,
      approvalStatus: 'approved'
    })
    mockSubmit.mockResolvedValue('submitted')
  })

  it('queues the change for review (202) instead of publishing', async () => {
    const res = await publishPOST(
      jsonRequest(url, 'POST', body),
      params('tpl_1')
    )
    expect(res.status).toBe(202)
    expect(await res.json()).toMatchObject({
      pendingApproval: true,
      previousVersion: 2
    })
    expect(mockSubmit).toHaveBeenCalledWith({
      templateId: 'tpl_1',
      payload: {
        changeReason: 'Update hazards',
        updates: { title: 'Fire Safety' }
      },
      reviewerIds: ['rev_1'],
      requestedById: 'admin_1'
    })
  })

  it('requires at least one reviewer', async () => {
    const res = await publishPOST(
      jsonRequest(url, 'POST', { changeReason: 'x' }),
      params('tpl_1')
    )
    expect(res.status).toBe(400)
    expect(mockSubmit).not.toHaveBeenCalled()
  })

  it('rejects reviewers who are not eligible', async () => {
    mockAreEligible.mockResolvedValue(false)
    const res = await publishPOST(
      jsonRequest(url, 'POST', body),
      params('tpl_1')
    )
    expect(res.status).toBe(400)
    expect(mockSubmit).not.toHaveBeenCalled()
  })

  it('refuses while a change is already awaiting review', async () => {
    mockGetDocumentTemplateById.mockResolvedValue({
      id: 'tpl_1',
      version: 2,
      approvalStatus: 'pending-review'
    })
    const res = await publishPOST(
      jsonRequest(url, 'POST', body),
      params('tpl_1')
    )
    expect(res.status).toBe(409)
    expect(mockSubmit).not.toHaveBeenCalled()
  })
})

describe('PATCH /api/admin/settings/template-reviewers', () => {
  const url = 'http://localhost/api/admin/settings/template-reviewers'

  it('rejects ids that are not staff admins', async () => {
    mockAreStaffAdmins.mockResolvedValue(false)
    const res = await reviewersPATCH(
      jsonRequest(url, 'PATCH', { reviewerIds: ['cust_1'] })
    )
    expect(res.status).toBe(400)
    expect(mockSetReviewers).not.toHaveBeenCalled()
  })

  it('saves the reviewer list and allows clearing it', async () => {
    const res = await reviewersPATCH(
      jsonRequest(url, 'PATCH', { reviewerIds: ['admin_1'] })
    )
    expect(res.status).toBe(200)
    expect(mockSetReviewers).toHaveBeenCalledWith(['admin_1'])

    const cleared = await reviewersPATCH(
      jsonRequest(url, 'PATCH', { reviewerIds: [] })
    )
    expect(cleared.status).toBe(200)
    expect(mockSetReviewers).toHaveBeenLastCalledWith([])
  })
})

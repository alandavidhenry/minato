import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockPrisma,
  mockPublish,
  mockCreateAssignments,
  mockGetUserById,
  mockGetUsersByCompany,
  mockResolve,
  mockSendNotification
} = vi.hoisted(() => ({
  mockPrisma: {
    user: { count: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
    documentTemplate: { findUnique: vi.fn(), update: vi.fn() },
    templateChangeRequest: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn()
    },
    $transaction: vi.fn()
  },
  mockPublish: vi.fn(),
  mockCreateAssignments: vi.fn(),
  mockGetUserById: vi.fn(),
  mockGetUsersByCompany: vi.fn(),
  mockResolve: vi.fn(),
  mockSendNotification: vi.fn()
}))

vi.mock('../prisma', () => ({ default: mockPrisma }))
vi.mock('../document-templates', () => ({
  publishNewTemplateVersion: mockPublish
}))
vi.mock('../assignments', () => ({
  createAssignmentsForNewVersion: mockCreateAssignments
}))
vi.mock('../email', () => ({
  sendAssignmentNotification: mockSendNotification
}))
vi.mock('../user-database', () => ({
  getUserById: mockGetUserById,
  getUsersByCompany: mockGetUsersByCompany,
  resolveEmailRecipients: mockResolve
}))

import {
  approveTemplateChange,
  areEligibleReviewers,
  areStaffAdmins,
  setTemplateReviewerIds,
  submitVersionChange,
  toVersionPublishParams
} from '../template-approvals'

const PENDING_CREATE = {
  id: 'req_1',
  templateId: 'tpl_1',
  kind: 'create',
  payload: null,
  status: 'pending',
  requestedById: 'author_1',
  reviewers: [{ reviewerId: 'rev_1' }, { reviewerId: 'rev_2' }]
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('areEligibleReviewers', () => {
  it('is false for an empty list without querying', async () => {
    expect(await areEligibleReviewers([])).toBe(false)
    expect(mockPrisma.user.count).not.toHaveBeenCalled()
  })

  it('is true only when every unique id is a flagged staff admin', async () => {
    mockPrisma.user.count.mockResolvedValue(2)
    expect(await areEligibleReviewers(['a', 'b', 'a'])).toBe(true)
    mockPrisma.user.count.mockResolvedValue(1)
    expect(await areEligibleReviewers(['a', 'b'])).toBe(false)
  })
})

describe('areStaffAdmins', () => {
  it('checks ids against staff admins regardless of the flag', async () => {
    mockPrisma.user.count.mockResolvedValue(1)
    expect(await areStaffAdmins(['a'])).toBe(true)
    mockPrisma.user.count.mockResolvedValue(0)
    expect(await areStaffAdmins(['x'])).toBe(false)
  })
})

describe('setTemplateReviewerIds', () => {
  it('clears the flag for everyone then sets it for the given ids in one transaction', async () => {
    mockPrisma.$transaction.mockResolvedValue([])
    expect(await setTemplateReviewerIds(['a', 'b'])).toBe(true)
    expect(mockPrisma.user.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ customerCompanyId: null }),
      data: { canReviewTemplates: false }
    })
    expect(mockPrisma.user.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: { in: ['a', 'b'] } }),
      data: { canReviewTemplates: true }
    })
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1)
  })

  it('returns false when the transaction fails', async () => {
    mockPrisma.$transaction.mockRejectedValue(new Error('db down'))
    expect(await setTemplateReviewerIds(['a'])).toBe(false)
  })
})

describe('submitVersionChange', () => {
  const payload = { changeReason: 'Fix typo', updates: { title: 'New' } }

  it('reports not-found for a missing template', async () => {
    mockPrisma.documentTemplate.findUnique.mockResolvedValue(null)
    expect(
      await submitVersionChange({
        templateId: 'tpl_1',
        payload,
        reviewerIds: ['rev_1'],
        requestedById: 'author_1'
      })
    ).toBe('not-found')
  })

  it('refuses while a change is already awaiting review', async () => {
    mockPrisma.documentTemplate.findUnique.mockResolvedValue({
      approvalStatus: 'pending-review'
    })
    expect(
      await submitVersionChange({
        templateId: 'tpl_1',
        payload,
        reviewerIds: ['rev_1'],
        requestedById: 'author_1'
      })
    ).toBe('already-pending')
    expect(mockPrisma.documentTemplate.update).not.toHaveBeenCalled()
  })

  it('marks the template pending and queues a new-version request with its reviewers', async () => {
    mockPrisma.documentTemplate.findUnique.mockResolvedValue({
      approvalStatus: 'approved'
    })
    mockPrisma.documentTemplate.update.mockResolvedValue({})
    expect(
      await submitVersionChange({
        templateId: 'tpl_1',
        payload,
        reviewerIds: ['rev_1', 'rev_2'],
        requestedById: 'author_1'
      })
    ).toBe('submitted')
    const call = mockPrisma.documentTemplate.update.mock.calls[0][0]
    expect(call.data.approvalStatus).toBe('pending-review')
    expect(call.data.changeRequests.create).toMatchObject({
      kind: 'new-version',
      requestedById: 'author_1',
      payload,
      reviewers: { create: [{ reviewerId: 'rev_1' }, { reviewerId: 'rev_2' }] }
    })
  })

  it('reports failed when the write throws', async () => {
    mockPrisma.documentTemplate.findUnique.mockResolvedValue({
      approvalStatus: 'approved'
    })
    mockPrisma.documentTemplate.update.mockRejectedValue(new Error('boom'))
    expect(
      await submitVersionChange({
        templateId: 'tpl_1',
        payload,
        reviewerIds: ['rev_1'],
        requestedById: 'author_1'
      })
    ).toBe('failed')
  })
})

describe('approveTemplateChange', () => {
  it('reports not-found when the template does not exist', async () => {
    mockPrisma.templateChangeRequest.findFirst.mockResolvedValue(null)
    mockPrisma.documentTemplate.findUnique.mockResolvedValue(null)
    expect(await approveTemplateChange('tpl_1', 'rev_1')).toEqual({
      ok: false,
      reason: 'not-found'
    })
  })

  it('reports not-pending when nothing is awaiting review', async () => {
    mockPrisma.templateChangeRequest.findFirst.mockResolvedValue(null)
    mockPrisma.documentTemplate.findUnique.mockResolvedValue({ id: 'tpl_1' })
    expect(await approveTemplateChange('tpl_1', 'rev_1')).toEqual({
      ok: false,
      reason: 'not-pending'
    })
  })

  it('forbids the requester from approving their own change', async () => {
    mockPrisma.templateChangeRequest.findFirst.mockResolvedValue({
      ...PENDING_CREATE,
      requestedById: 'rev_1'
    })
    expect(await approveTemplateChange('tpl_1', 'rev_1')).toEqual({
      ok: false,
      reason: 'self-approval'
    })
    expect(mockPrisma.templateChangeRequest.updateMany).not.toHaveBeenCalled()
  })

  it('forbids approval by someone who was not selected as a reviewer', async () => {
    mockPrisma.templateChangeRequest.findFirst.mockResolvedValue(PENDING_CREATE)
    expect(await approveTemplateChange('tpl_1', 'stranger')).toEqual({
      ok: false,
      reason: 'not-reviewer'
    })
  })

  it('approves a first-publish request by any selected reviewer, without publishing', async () => {
    mockPrisma.templateChangeRequest.findFirst.mockResolvedValue(PENDING_CREATE)
    mockPrisma.templateChangeRequest.updateMany.mockResolvedValue({ count: 1 })
    mockPrisma.documentTemplate.update.mockResolvedValue({})
    const result = await approveTemplateChange('tpl_1', 'rev_2')
    expect(result).toEqual({
      ok: true,
      kind: 'create',
      newVersion: null,
      assignments: []
    })
    expect(mockPrisma.templateChangeRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'req_1', status: 'pending' },
      data: expect.objectContaining({
        status: 'approved',
        decidedById: 'rev_2'
      })
    })
    expect(mockPrisma.documentTemplate.update).toHaveBeenCalledWith({
      where: { id: 'tpl_1' },
      data: expect.objectContaining({
        approvalStatus: 'approved',
        approvedById: 'rev_2'
      })
    })
    expect(mockPublish).not.toHaveBeenCalled()
  })

  it('does not apply twice when another reviewer claimed the request first', async () => {
    mockPrisma.templateChangeRequest.findFirst.mockResolvedValue(PENDING_CREATE)
    mockPrisma.templateChangeRequest.updateMany.mockResolvedValue({ count: 0 })
    expect(await approveTemplateChange('tpl_1', 'rev_1')).toEqual({
      ok: false,
      reason: 'not-pending'
    })
    expect(mockPrisma.documentTemplate.update).not.toHaveBeenCalled()
  })

  it('publishes a queued new version and creates its assignments on approval', async () => {
    const payload = { changeReason: 'Update', updates: { title: 'V2' } }
    mockPrisma.templateChangeRequest.findFirst.mockResolvedValue({
      ...PENDING_CREATE,
      kind: 'new-version',
      payload
    })
    mockPrisma.templateChangeRequest.updateMany.mockResolvedValue({ count: 1 })
    mockPublish.mockResolvedValue({ id: 'tpl_1', version: 3 })
    mockPrisma.documentTemplate.update.mockResolvedValue({})
    mockCreateAssignments.mockResolvedValue([{ id: 'a1' }])

    const result = await approveTemplateChange('tpl_1', 'rev_1')

    expect(mockPublish).toHaveBeenCalledWith(
      'tpl_1',
      expect.objectContaining({
        changeReason: 'Update',
        title: 'V2',
        publishedBy: 'author_1'
      })
    )
    expect(mockCreateAssignments).toHaveBeenCalledWith('tpl_1', 3)
    expect(result).toEqual({
      ok: true,
      kind: 'new-version',
      newVersion: 3,
      assignments: [{ id: 'a1' }]
    })
  })

  it('releases the claim so the change can be approved again if publishing fails', async () => {
    mockPrisma.templateChangeRequest.findFirst.mockResolvedValue({
      ...PENDING_CREATE,
      kind: 'new-version',
      payload: { changeReason: 'x', updates: {} }
    })
    mockPrisma.templateChangeRequest.updateMany.mockResolvedValue({ count: 1 })
    mockPublish.mockResolvedValue(null)

    expect(await approveTemplateChange('tpl_1', 'rev_1')).toEqual({
      ok: false,
      reason: 'publish-failed'
    })
    expect(mockPrisma.templateChangeRequest.update).toHaveBeenCalledWith({
      where: { id: 'req_1' },
      data: { status: 'pending', decidedAt: null, decidedById: null }
    })
    expect(mockCreateAssignments).not.toHaveBeenCalled()
  })
})

describe('toVersionPublishParams', () => {
  it('only passes content keys that were present, keeping explicit nulls', () => {
    const params = toVersionPublishParams(
      { changeReason: 'Why', updates: { title: 'T', formSchema: null } },
      'author_1'
    )
    expect(params).toMatchObject({
      changeReason: 'Why',
      publishedBy: 'author_1',
      title: 'T',
      formSchema: null
    })
    expect(params).not.toHaveProperty('questions')
  })
})

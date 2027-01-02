import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  approveCompanyRiskAssessment,
  completeCompanyRiskAssessment,
  discardCompanyRiskAssessmentChanges,
  getAssignmentBlock,
  getCompanyRiskAssessment,
  listCompanyRiskAssessments,
  returnCompanyRiskAssessment,
  saveCompanyRiskAssessment,
  submitCompanyRiskAssessment
} from '@/lib/company-risk-assessments'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

const { template, history, transaction } = vi.hoisted(() => ({
  template: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  history: { create: vi.fn() },
  transaction: vi.fn()
}))
vi.mock('@/lib/prisma', () => ({
  default: {
    documentTemplate: template,
    templateVersionHistory: history,
    $transaction: transaction
  }
}))

const NOW = new Date('2027-01-15T10:00:00Z')
const SAVED = '2027-01-14T09:00:00.000Z'
const RATING = { likelihood: 2, severity: 3 } as const

const DRAFT: RiskAssessmentContent = {
  reference: 'RA1',
  processOrActivity: 'Using ladders',
  notices: [],
  companyName: 'Acme',
  location: 'Warehouse',
  reviewPeriodMonths: 6,
  hazards: [
    {
      id: 'h1',
      hazard: 'Falls',
      personsAtRisk: 'Staff',
      existingControls: 'Training',
      furtherActions: '',
      initialRating: RATING,
      residualRating: RATING
    }
  ]
}
const COMPLETED: RiskAssessmentContent = {
  ...DRAFT,
  assessment: {
    assessedById: 'u0',
    assessedByName: 'First Assessor',
    assessedAt: '2026-06-01T00:00:00.000Z'
  }
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ra',
    title: 'Ladders',
    version: 1,
    questions: null,
    changeReason: null,
    riskAssessment: DRAFT,
    riskAssessmentDraft: null,
    riskAssessmentSubmission: null,
    riskAssessmentReturn: null,
    ownerCompany: { requireSecondApproval: false },
    reviewDueAt: new Date('2027-06-01T00:00:00Z'),
    updatedAt: new Date(SAVED),
    ...overrides
  }
}
const pending = {
  title: 'Ladders and steps',
  content: { ...DRAFT, processOrActivity: 'New text' },
  questions: null
}
const changedRow = () =>
  row({
    version: 3,
    changeReason: 'Older reason',
    riskAssessment: COMPLETED,
    riskAssessmentDraft: pending
  })

const complete = (changeReason?: string) =>
  completeCompanyRiskAssessment('ra', 'c1', {
    assessor: { id: 'u1', name: 'Sam Lee' },
    ownsReview: true,
    expectedUpdatedAt: SAVED,
    changeReason,
    now: NOW
  })

beforeEach(() => {
  vi.resetAllMocks()
  template.findFirst.mockResolvedValue(row())
  template.update.mockResolvedValue({
    ...row(),
    updatedAt: new Date('2027-01-15T10:00:00Z')
  })
  transaction.mockImplementation((calls: Promise<unknown>[]) =>
    Promise.all(calls)
  )
})

describe('reading', () => {
  it('only ever looks inside the given company', async () => {
    await getCompanyRiskAssessment('ra', 'c1')
    expect(template.findFirst).toHaveBeenCalledWith({
      where: { id: 'ra', ownerCompanyId: 'c1', sourceType: 'risk-assessment' },
      include: { ownerCompany: { select: { requireSecondApproval: true } } }
    })
  })

  it('has nothing to sign until it is completed', async () => {
    const ra = await getCompanyRiskAssessment('ra', 'c1')
    expect(ra).toMatchObject({
      status: 'draft',
      completed: null,
      reviewDueAt: null
    })
  })

  it('keeps later edits apart from the completed text', async () => {
    template.findFirst.mockResolvedValue(changedRow())
    const ra = await getCompanyRiskAssessment('ra', 'c1')
    expect(ra?.status).toBe('changed')
    expect(ra?.completed?.content.processOrActivity).toBe('Using ladders')
    expect(ra?.latest.content.processOrActivity).toBe('New text')
  })

  it('lists summaries without the content', async () => {
    template.findMany.mockResolvedValue([changedRow()])
    const [item] = await listCompanyRiskAssessments('c1')
    expect(item).toEqual({
      id: 'ra',
      title: 'Ladders and steps',
      reference: 'RA1',
      hazardCount: 1,
      version: 3,
      status: 'changed',
      awaitingApproval: false,
      assessedByName: 'First Assessor',
      reviewDueAt: '2027-06-01T00:00:00.000Z',
      updatedAt: SAVED
    })
  })
})

describe('saving', () => {
  const text = { title: 'T', content: COMPLETED, questions: null }

  it('saves a draft in place and ignores an assessor sent by the client', async () => {
    const result = await saveCompanyRiskAssessment('ra', 'c1', text, SAVED)
    expect(result).toEqual({ ok: true, updatedAt: '2027-01-15T10:00:00.000Z' })
    const { where, data } = template.update.mock.calls[0][0]
    expect(where).toMatchObject({
      ownerCompanyId: 'c1',
      updatedAt: new Date(SAVED)
    })
    expect(data.riskAssessment.assessment).toBeNull()
  })

  it('never touches the signed text of a completed one', async () => {
    template.findFirst.mockResolvedValue(row({ riskAssessment: COMPLETED }))
    await saveCompanyRiskAssessment('ra', 'c1', text, SAVED)
    const { data } = template.update.mock.calls[0][0]
    expect(Object.keys(data)).toEqual(['riskAssessmentDraft'])
    expect(data.riskAssessmentDraft.content.assessment).toBeNull()
  })

  it('reports a clash when someone else saved first', async () => {
    template.update.mockRejectedValue({ code: 'P2025' })
    expect(await saveCompanyRiskAssessment('ra', 'c1', text, SAVED)).toEqual({
      ok: false,
      reason: 'conflict'
    })
    expect(
      await discardCompanyRiskAssessmentChanges('ra', 'c1', SAVED)
    ).toEqual({ ok: false, reason: 'conflict' })
  })

  it("cannot find another company's", async () => {
    template.findFirst.mockResolvedValue(null)
    expect(await saveCompanyRiskAssessment('ra', 'c2', text, SAVED)).toEqual({
      ok: false,
      reason: 'not-found'
    })
    expect(template.update).not.toHaveBeenCalled()
  })
})

describe('completing', () => {
  it('records the assessor, date and review date, and stays at version 1', async () => {
    expect(await complete()).toMatchObject({ ok: true, isNewVersion: false })
    const { where, data } = template.update.mock.calls[0][0]
    expect(where.updatedAt).toEqual(new Date(SAVED))
    expect(data.riskAssessment.assessment).toEqual({
      assessedById: 'u1',
      assessedByName: 'Sam Lee',
      assessedAt: NOW.toISOString()
    })
    expect(data.reviewDueAt.toISOString().slice(0, 10)).toBe('2027-07-15')
    expect(data).toMatchObject({ reviewPeriodMonths: 6, reviewOwnerId: 'u1' })
    expect(data).not.toHaveProperty('version')
    expect(history.create).not.toHaveBeenCalled()
  })

  it('refuses while anything is missing', async () => {
    template.findFirst.mockResolvedValue(
      row({ riskAssessment: { ...DRAFT, location: '' } })
    )
    expect(await complete()).toEqual({
      ok: false,
      reason: 'incomplete',
      issues: [{ code: 'missing-location' }]
    })
    expect(template.update).not.toHaveBeenCalled()
  })

  it('archives the old version when completing changes', async () => {
    template.findFirst.mockResolvedValue(changedRow())
    expect(await complete(' New ladder type ')).toMatchObject({
      ok: true,
      isNewVersion: true
    })
    const { data } = template.update.mock.calls[0][0]
    expect(data).toMatchObject({
      title: 'Ladders and steps',
      version: { increment: 1 },
      changeReason: 'New ladder type'
    })
    expect(data.riskAssessment.processOrActivity).toBe('New text')
    expect(history.create.mock.calls[0][0].data).toMatchObject({
      version: 3,
      changeReason: 'Older reason',
      snapshot: { title: 'Ladders', riskAssessment: COMPLETED }
    })
  })

  it('needs a reason for a new version, and something to complete', async () => {
    template.findFirst.mockResolvedValue(changedRow())
    expect(await complete('  ')).toEqual({
      ok: false,
      reason: 'missing-change-reason'
    })
    template.findFirst.mockResolvedValue(row({ riskAssessment: COMPLETED }))
    expect(await complete('x')).toEqual({ ok: false, reason: 'no-changes' })
  })

  it('refuses when the text changed after the person read it', async () => {
    template.update.mockRejectedValue({ code: 'P2025' })
    expect(await complete()).toEqual({ ok: false, reason: 'conflict' })
  })

  it('leaves the review owner alone for an owner admin', async () => {
    await completeCompanyRiskAssessment('ra', 'c1', {
      assessor: { id: 'owner', name: 'Consultant' },
      ownsReview: false,
      expectedUpdatedAt: SAVED,
      now: NOW
    })
    expect(template.update.mock.calls[0][0].data).not.toHaveProperty(
      'reviewOwnerId'
    )
  })
})

describe('second approval', () => {
  const SAM = { id: 'u1', name: 'Sam Lee' }
  const ALEX = { id: 'u2', name: 'Alex Roe' }
  const ON = { ownerCompany: { requireSecondApproval: true } }
  const SUBMISSION = {
    submittedById: 'u1',
    submittedByName: 'Sam Lee',
    submittedAt: '2027-01-10T08:00:00.000Z',
    changeReason: null
  }
  const waiting = (overrides: Record<string, unknown> = {}) =>
    row({ ...ON, riskAssessmentSubmission: SUBMISSION, ...overrides })
  const submit = (changeReason?: string) =>
    submitCompanyRiskAssessment('ra', 'c1', {
      assessor: SAM,
      expectedUpdatedAt: SAVED,
      changeReason,
      now: NOW
    })
  const approve = (approver = ALEX) =>
    approveCompanyRiskAssessment('ra', 'c1', {
      approver,
      expectedUpdatedAt: SAVED,
      now: NOW
    })
  const giveBack = (comment: string | null, by = ALEX) =>
    returnCompanyRiskAssessment('ra', 'c1', {
      comment,
      by,
      expectedUpdatedAt: SAVED,
      now: NOW
    })

  it('stops one person completing it alone', async () => {
    template.findFirst.mockResolvedValue(row(ON))
    expect(await complete()).toEqual({ ok: false, reason: 'needs-approval' })
    expect(template.update).not.toHaveBeenCalled()
  })

  it('records who sent it, without completing it', async () => {
    template.findFirst.mockResolvedValue(row(ON))
    expect(await submit()).toEqual({ ok: true, title: 'Ladders' })
    const { where, data } = template.update.mock.calls[0][0]
    expect(where.updatedAt).toEqual(new Date(SAVED))
    expect(data).toEqual({
      riskAssessmentSubmission: {
        ...SUBMISSION,
        submittedAt: NOW.toISOString()
      },
      riskAssessmentReturn: 'DbNull'
    })
  })

  it('is only sent when it is ready and the company needs it', async () => {
    template.findFirst.mockResolvedValue(
      row({ ...ON, riskAssessment: { ...DRAFT, location: '' } })
    )
    expect(await submit()).toMatchObject({ reason: 'incomplete' })
    template.findFirst.mockResolvedValue({ ...changedRow(), ...ON })
    expect(await submit()).toMatchObject({ reason: 'missing-change-reason' })
    template.findFirst.mockResolvedValue(row())
    expect(await submit()).toMatchObject({ reason: 'approval-not-required' })
    template.findFirst.mockResolvedValue(waiting())
    expect(await submit()).toMatchObject({ reason: 'awaiting-approval' })
    expect(template.update).not.toHaveBeenCalled()
  })

  it('cannot be edited, discarded or completed while it waits', async () => {
    // Even if the company has since turned the setting off
    template.findFirst.mockResolvedValue(
      waiting({ ownerCompany: { requireSecondApproval: false } })
    )
    const locked = { ok: false, reason: 'awaiting-approval' }
    const text = { title: 'T', content: DRAFT, questions: null }
    expect(await saveCompanyRiskAssessment('ra', 'c1', text, SAVED)).toEqual(
      locked
    )
    expect(
      await discardCompanyRiskAssessmentChanges('ra', 'c1', SAVED)
    ).toEqual(locked)
    expect(await complete()).toEqual(locked)
    expect(template.update).not.toHaveBeenCalled()
  })

  it('records both people when the second approves', async () => {
    template.findFirst.mockResolvedValue(waiting())
    expect(await approve()).toMatchObject({ ok: true, isNewVersion: false })
    const { where, data } = template.update.mock.calls[0][0]
    expect(where.updatedAt).toEqual(new Date(SAVED))
    expect(data.riskAssessment.assessment).toEqual({
      assessedById: 'u1',
      assessedByName: 'Sam Lee',
      assessedAt: SUBMISSION.submittedAt,
      approvedById: 'u2',
      approvedByName: 'Alex Roe',
      approvedAt: NOW.toISOString()
    })
    expect(data.riskAssessment.reviewedByName).toBe('Alex Roe')
    // Six months from the approval, not from when it was sent
    expect(data.reviewDueAt.toISOString().slice(0, 10)).toBe('2027-07-15')
    expect(data).toMatchObject({
      riskAssessmentSubmission: 'DbNull',
      reviewOwnerId: 'u1'
    })
  })

  it('makes a new version with the reason the assessor gave', async () => {
    template.findFirst.mockResolvedValue({
      ...changedRow(),
      ...ON,
      riskAssessmentSubmission: { ...SUBMISSION, changeReason: 'New ladder' }
    })
    expect(await approve()).toMatchObject({ ok: true, isNewVersion: true })
    expect(template.update.mock.calls[0][0].data.changeReason).toBe(
      'New ladder'
    )
    expect(history.create.mock.calls[0][0].data.publishedBy).toBe('u2')
  })

  it('never lets someone approve their own, or one not sent', async () => {
    template.findFirst.mockResolvedValue(waiting())
    expect(await approve(SAM)).toEqual({ ok: false, reason: 'own-submission' })
    template.findFirst.mockResolvedValue(row(ON))
    expect(await approve()).toEqual({ ok: false, reason: 'not-submitted' })
    expect(template.update).not.toHaveBeenCalled()
  })

  it('does not approve text that changed after it was read', async () => {
    template.findFirst.mockResolvedValue(waiting())
    template.update.mockRejectedValue({ code: 'P2025' })
    expect(await approve()).toEqual({ ok: false, reason: 'conflict' })
  })

  it('goes back with a comment from anyone but the sender', async () => {
    template.findFirst.mockResolvedValue(waiting())
    expect(await giveBack(null)).toEqual({
      ok: false,
      reason: 'missing-comment'
    })
    expect(await giveBack('Add LPG')).toEqual({
      ok: true,
      title: 'Ladders',
      submittedById: 'u1'
    })
    expect(template.update.mock.calls[0][0].data).toEqual({
      riskAssessmentSubmission: 'DbNull',
      riskAssessmentReturn: {
        returnedByName: 'Alex Roe',
        returnedAt: NOW.toISOString(),
        comment: 'Add LPG'
      }
    })
  })

  it('lets the sender take it back without a comment', async () => {
    template.findFirst.mockResolvedValue(waiting())
    expect(await giveBack(null, SAM)).toMatchObject({ ok: true })
    expect(template.update.mock.calls[0][0].data.riskAssessmentReturn).toBe(
      'DbNull'
    )
  })
})

describe('getAssignmentBlock', () => {
  const ra = { sourceType: 'risk-assessment', ownerCompanyId: 'c1' }

  it('only allows completed company assessments', () => {
    expect(getAssignmentBlock({ ...ra, riskAssessment: COMPLETED })).toBeNull()
    expect(getAssignmentBlock({ ...ra, riskAssessment: DRAFT })).toMatch(
      /Complete/
    )
    expect(
      getAssignmentBlock({
        ...ra,
        ownerCompanyId: null,
        riskAssessment: DRAFT
      })
    ).toMatch(/Library/)
  })

  it('leaves other templates alone', () => {
    expect(
      getAssignmentBlock({
        sourceType: 'form',
        ownerCompanyId: null,
        riskAssessment: null
      })
    ).toBeNull()
  })
})

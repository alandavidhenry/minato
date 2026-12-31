import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  completeCompanyRiskAssessment,
  discardCompanyRiskAssessmentChanges,
  getAssignmentBlock,
  getCompanyRiskAssessment,
  listCompanyRiskAssessments,
  saveCompanyRiskAssessment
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
      where: { id: 'ra', ownerCompanyId: 'c1', sourceType: 'risk-assessment' }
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

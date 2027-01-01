import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as complete } from '../customer/admin/risk-assessments/[id]/complete/route'
import { POST as discard } from '../customer/admin/risk-assessments/[id]/discard/route'
import { POST as suggest } from '../customer/admin/risk-assessments/[id]/generate-questions/route'
import { GET as getPdf } from '../customer/admin/risk-assessments/[id]/pdf/route'
import {
  DELETE as remove,
  GET as getOne
} from '../customer/admin/risk-assessments/[id]/route'
import { GET as preview } from '../customer/admin/risk-assessments/library/[id]/route'
import { GET as search } from '../customer/admin/risk-assessments/library/route'

const { mockSession, lib } = vi.hoisted(() => ({
  mockSession: vi.fn(),
  lib: {
    get: vi.fn(),
    complete: vi.fn(),
    discard: vi.fn(),
    getById: vi.fn(),
    remove: vi.fn(),
    search: vi.fn(),
    assignVersion: vi.fn(),
    notify: vi.fn(),
    pdf: vi.fn(),
    sourceText: vi.fn(),
    generate: vi.fn(),
    aiDraft: vi.fn()
  }
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockSession }))
vi.mock('@/lib/company-risk-assessments', () => ({
  getCompanyRiskAssessment: lib.get,
  completeCompanyRiskAssessment: lib.complete,
  discardCompanyRiskAssessmentChanges: lib.discard,
  saveCompanyRiskAssessment: vi.fn()
}))
vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: lib.getById,
  deleteDocumentTemplate: lib.remove
}))
vi.mock('@/lib/risk-assessment-library', () => ({
  searchRiskAssessmentLibrary: lib.search
}))
vi.mock('@/lib/assignments', () => ({
  createAssignmentsForNewVersion: lib.assignVersion
}))
vi.mock('@/lib/version-notifications', () => ({
  notifyNewVersionAssignments: lib.notify
}))
vi.mock('@/lib/pdf/risk-assessment-pdf', () => ({
  generateRiskAssessmentPDF: lib.pdf
}))
vi.mock('@/lib/comprehension-question-source', () => ({
  getTemplateSourceText: lib.sourceText
}))
vi.mock('@/lib/comprehension-question-generation', () => ({
  suggestCompanyQuestions: lib.generate
}))
vi.mock('@/lib/ai-usage', () => ({ getAiDraftInfo: lib.aiDraft }))

const UPDATED_AT = '2026-01-01T00:00:00.000Z'
const LATEST = {
  title: 'Loading – bay / "A"',
  content: { processOrActivity: 'Latest' },
  questions: null
}
const RA = {
  id: 'ra_1',
  version: 2,
  status: 'changed',
  latest: LATEST,
  completed: { ...LATEST, content: { processOrActivity: 'Signed' } },
  updatedAt: UPDATED_AT,
  reviewDueAt: '2028-01-01T00:00:00.000Z'
}

const params = { params: Promise.resolve({ id: 'ra_1' }) }

function request(body?: unknown, query = '') {
  return new NextRequest(`http://localhost/api/x${query}`, {
    method: body === undefined ? 'GET' : 'POST',
    body: body === undefined ? undefined : JSON.stringify(body)
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mockSession.mockResolvedValue({
    user: {
      id: 'user_1',
      name: 'Jane Smith',
      roles: ['Customer Admin'],
      customerCompanyId: 'co_1'
    }
  })
  lib.get.mockResolvedValue(RA)
})

describe('library routes', () => {
  it.each(['?page=0', '?page=501', '?page=1.5', `?q=${'a'.repeat(201)}`])(
    'refuses %s',
    async (query) => {
      expect((await search(request(undefined, query))).status).toBe(400)
      expect(lib.search).not.toHaveBeenCalled()
    }
  )

  it('searches with the query and page', async () => {
    lib.search.mockResolvedValue({ items: [], total: 0 })
    await search(request(undefined, '?q=fork&page=3'))
    expect(lib.search).toHaveBeenCalledWith({ query: 'fork', page: 3 })
  })

  const LIBRARY = {
    title: 'Forklift',
    ownerCompanyId: null,
    approvalStatus: 'approved',
    riskAssessment: { hazards: [] }
  }

  it('previews an approved library assessment', async () => {
    lib.getById.mockResolvedValue(LIBRARY)
    const res = await preview(request(), params)
    expect(await res.json()).toEqual({
      title: 'Forklift',
      content: { hazards: [] }
    })
  })

  it.each([
    { ownerCompanyId: 'co_9' },
    { approvalStatus: 'pending-review' },
    { riskAssessment: null }
  ])('does not preview %o', async (change) => {
    lib.getById.mockResolvedValue({ ...LIBRARY, ...change })
    expect((await preview(request(), params)).status).toBe(404)
  })
})

describe('GET and DELETE one', () => {
  it('returns the company’s own', async () => {
    const res = await getOne(request(), params)
    expect((await res.json()).riskAssessment.id).toBe('ra_1')
    expect(lib.get).toHaveBeenCalledWith('ra_1', 'co_1')
  })

  it('says how AI drafted it, only until it is completed', async () => {
    const aiDraft = { createdAt: UPDATED_AT, sources: [] }
    lib.aiDraft.mockResolvedValue(aiDraft)
    expect((await (await getOne(request(), params)).json()).aiDraft).toBeNull()
    expect(lib.aiDraft).not.toHaveBeenCalled()

    lib.get.mockResolvedValue({ ...RA, status: 'draft', completed: null })
    const res = await getOne(request(), params)
    expect((await res.json()).aiDraft).toEqual(aiDraft)
    expect(lib.aiDraft).toHaveBeenCalledWith('ra_1', 'co_1')
  })

  it('does not delete another company’s', async () => {
    lib.get.mockResolvedValue(null)
    expect((await remove(request(), params)).status).toBe(404)
    expect(lib.remove).not.toHaveBeenCalled()
  })

  it('answers 409 when it has assignments', async () => {
    lib.remove.mockResolvedValue(false)
    expect((await remove(request(), params)).status).toBe(409)
  })
})

describe('discard', () => {
  it.each([
    [{ ok: true, updatedAt: UPDATED_AT }, 200],
    [{ ok: false, reason: 'conflict' }, 409]
  ])('answers %o', async (result, status) => {
    lib.discard.mockResolvedValue(result)
    const res = await discard(request({ updatedAt: UPDATED_AT }), params)
    expect(res.status).toBe(status)
    expect(lib.discard).toHaveBeenCalledWith('ra_1', 'co_1', UPDATED_AT)
  })

  it('needs updatedAt', async () => {
    expect((await discard(request({}), params)).status).toBe(400)
    expect(lib.discard).not.toHaveBeenCalled()
  })
})

describe('complete', () => {
  const body = { updatedAt: UPDATED_AT, changeReason: ' New lift ' }
  const done = { ok: true, title: 'T', version: 1, isNewVersion: false }

  it('records the signed-in person as assessor', async () => {
    lib.complete.mockResolvedValue(done)
    const res = await complete(
      request({ ...body, assessor: { id: 'x', name: 'X' } }),
      params
    )
    expect(await res.json()).toEqual({ version: 1, assignmentsCreated: 0 })
    expect(lib.complete).toHaveBeenCalledWith('ra_1', 'co_1', {
      assessor: { id: 'user_1', name: 'Jane Smith' },
      ownsReview: true,
      expectedUpdatedAt: UPDATED_AT,
      changeReason: 'New lift'
    })
    expect(lib.assignVersion).not.toHaveBeenCalled()
  })

  it('reassigns and notifies for a new version', async () => {
    lib.complete.mockResolvedValue({
      ...done,
      version: 2,
      isNewVersion: true
    })
    lib.assignVersion.mockResolvedValue([{ id: 'a1' }])
    const res = await complete(request(body), params)
    expect(await res.json()).toEqual({ version: 2, assignmentsCreated: 1 })
    expect(lib.assignVersion).toHaveBeenCalledWith('ra_1', 2)
    expect(lib.notify).toHaveBeenCalledWith([{ id: 'a1' }], 'T')
  })

  it.each([
    ['not-found', 404],
    ['conflict', 409],
    ['no-changes', 409],
    ['missing-change-reason', 400]
  ])('answers %s with %i', async (reason, status) => {
    lib.complete.mockResolvedValue({ ok: false, reason })
    expect((await complete(request(body), params)).status).toBe(status)
  })

  it('returns what is missing', async () => {
    const issues = [{ code: 'no-hazards' }]
    lib.complete.mockResolvedValue({
      ok: false,
      reason: 'incomplete',
      issues
    })
    const res = await complete(request(body), params)
    expect(res.status).toBe(422)
    expect((await res.json()).issues).toEqual(issues)
  })
})

describe('PDF', () => {
  beforeEach(() => {
    lib.pdf.mockResolvedValue(Buffer.from('%PDF'))
  })

  it('prints the completed text inline with a safe name', async () => {
    const res = await getPdf(request(), params)
    expect(lib.pdf).toHaveBeenCalledWith({
      content: { processOrActivity: 'Signed' },
      version: 2,
      reviewDueAt: RA.reviewDueAt
    })
    const disposition = res.headers.get('Content-Disposition')!
    expect(disposition).toMatch(/^inline; filename="Loading _ bay A\.pdf"/)
    expect(res.headers.get('Content-Type')).toBe('application/pdf')
  })

  it('prints the latest text of a draft', async () => {
    lib.get.mockResolvedValue({ ...RA, completed: null })
    await getPdf(request(), params)
    expect(lib.pdf).toHaveBeenCalledWith({
      content: LATEST.content,
      version: null,
      reviewDueAt: RA.reviewDueAt
    })
  })
})

describe('suggest questions', () => {
  beforeEach(() => {
    lib.getById.mockResolvedValue({ id: 'ra_1', sourceType: 'x' })
  })

  it('reads the latest text and saves nothing', async () => {
    lib.sourceText.mockResolvedValue('text')
    lib.generate.mockResolvedValue([])
    const res = await suggest(request({}), params)
    expect(await res.json()).toEqual({ questions: [] })
    expect(lib.sourceText).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'ra_1',
        title: LATEST.title,
        riskAssessment: LATEST.content
      })
    )
  })

  it('answers 429 when the allowance is used up', async () => {
    lib.sourceText.mockResolvedValue('text')
    lib.generate.mockResolvedValue(null)
    expect((await suggest(request({}), params)).status).toBe(429)
    expect(lib.generate).toHaveBeenCalledWith('text', {
      companyId: 'co_1',
      userId: 'user_1'
    })
  })

  it('answers 400 when there is no text', async () => {
    lib.sourceText.mockRejectedValue(new Error('No text'))
    const res = await suggest(request({}), params)
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('No text')
  })

  it('answers 404 for another company’s', async () => {
    lib.get.mockResolvedValue(null)
    expect((await suggest(request({}), params)).status).toBe(404)
  })
})

import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET, POST } from '../customer/admin/risk-assessments/draft/route'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  configured: vi.fn(),
  allowance: vi.fn(),
  reserve: vi.fn(),
  finish: vi.fn(),
  failed: vi.fn(),
  company: vi.fn(),
  create: vi.fn(),
  draft: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mocks.session }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined })
}))
vi.mock('@/lib/ai-client', () => ({
  isAiDraftingConfigured: mocks.configured
}))
vi.mock('@/lib/ai-usage', () => ({
  getAiAllowance: mocks.allowance,
  reserveAiGeneration: mocks.reserve,
  finishAiGeneration: mocks.finish,
  failAiGeneration: mocks.failed
}))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: mocks.company
}))
vi.mock('@/lib/document-templates', () => ({
  createDocumentTemplate: mocks.create
}))
vi.mock('@/lib/risk-assessment-generation', () => ({
  generateRiskAssessment: mocks.draft
}))
vi.mock('@/lib/prisma', () => ({ default: {} }))

const REVIEW = { addedHazards: ['Fire'], concerns: [], model: 'checker' }

function signIn(permissions: string[] = ['ra:edit']) {
  mocks.session.mockResolvedValue({
    user: {
      id: 'u1',
      roles: ['Customer User'],
      customerCompanyId: 'c1',
      companyPermissions: permissions
    }
  })
}
const post = (body: unknown = { activity: 'Welding' }) =>
  POST(
    new NextRequest('http://localhost/x', {
      method: 'POST',
      body: JSON.stringify(body)
    })
  )

beforeEach(() => {
  vi.resetAllMocks()
  signIn()
  mocks.configured.mockReturnValue(true)
  mocks.company.mockResolvedValue({ id: 'c1', name: 'Acme' })
  mocks.reserve.mockResolvedValue({ ok: true, id: 'g1', used: 1, limit: 5 })
  mocks.draft.mockResolvedValue({
    title: 'Welding',
    content: { hazards: [], reviewPeriodMonths: 12 },
    sourceIds: ['RA1'],
    model: 'm',
    inputTokens: 1,
    outputTokens: 2,
    review: REVIEW,
    reviewError: null,
    draftMs: 10,
    reviewMs: 5
  })
  mocks.create.mockResolvedValue({ id: 't1' })
})

describe('POST /api/customer/admin/risk-assessments/draft', () => {
  it('saves a draft for this company and records what it used', async () => {
    const res = await post()
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ id: 't1' })
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      ownerCompanyId: 'c1',
      sourceType: 'risk-assessment'
    })
    expect(mocks.finish).toHaveBeenCalledWith('g1', {
      model: 'm',
      inputTokens: 1,
      outputTokens: 2,
      sourceIds: ['RA1'],
      result: {
        title: 'Welding',
        content: { hazards: [], reviewPeriodMonths: 12 },
        review: REVIEW
      },
      templateId: 't1'
    })
  })

  it.each([
    [[], 403],
    [['files:view'], 403]
  ])('needs permission to edit: %j', async (permissions, status) => {
    signIn(permissions)
    expect((await post()).status).toBe(status)
    expect(mocks.reserve).not.toHaveBeenCalled()
  })

  it('checks the description before using any allowance', async () => {
    expect((await post({ activity: '' })).status).toBe(400)
    expect(mocks.reserve).not.toHaveBeenCalled()
  })

  it('says so when AI is not set up', async () => {
    mocks.configured.mockReturnValue(false)
    expect((await post()).status).toBe(503)
    expect(mocks.reserve).not.toHaveBeenCalled()
  })

  it('stops at the monthly limit without calling the model', async () => {
    mocks.reserve.mockResolvedValue({ ok: false, used: 5, limit: 5 })
    const res = await post()
    expect(res.status).toBe(429)
    expect((await res.json()).error).toContain('all 5 AI drafts')
    expect(mocks.draft).not.toHaveBeenCalled()
  })

  it('gives the use back and hides the cause when it fails', async () => {
    mocks.draft.mockRejectedValue(new Error('secret detail'))
    const res = await post()
    expect(res.status).toBe(502)
    expect(JSON.stringify(await res.json())).not.toContain('secret')
    expect(mocks.failed).toHaveBeenCalledWith('g1')
  })
})

describe('GET /api/customer/admin/risk-assessments/draft', () => {
  it('reports what is left', async () => {
    mocks.allowance.mockResolvedValue({ used: 2, limit: 5 })
    expect(await (await GET()).json()).toEqual({
      available: true,
      used: 2,
      limit: 5
    })
  })
})

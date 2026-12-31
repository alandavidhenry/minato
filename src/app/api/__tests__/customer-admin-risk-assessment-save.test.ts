import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PUT } from '../customer/admin/risk-assessments/[id]/route'
import { PATCH } from '../customer/admin/templates/[id]/route'

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))

const { mockGetById, mockUpdate } = vi.hoisted(() => ({
  mockGetById: vi.fn(),
  mockUpdate: vi.fn()
}))
vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: mockGetById,
  updateDocumentTemplate: mockUpdate,
  deleteDocumentTemplate: vi.fn()
}))
vi.mock('@/lib/user-database', () => ({ getUserById: vi.fn() }))

const { mockSave } = vi.hoisted(() => ({ mockSave: vi.fn() }))
vi.mock('@/lib/company-risk-assessments', () => ({
  getCompanyRiskAssessment: vi.fn(),
  saveCompanyRiskAssessment: mockSave
}))

const CUSTOMER_ADMIN = {
  user: {
    id: 'user_1',
    roles: ['Customer Admin'],
    customerCompanyId: 'company_1'
  }
}

const COMPANY_RA = {
  id: 'copy_1',
  title: 'Work Experience',
  sourceType: 'risk-assessment',
  ownerCompanyId: 'company_1'
}

const CONTENT = {
  reference: 'RA762',
  processOrActivity: 'Work Experience',
  notices: [],
  notes: 'Mentor needed',
  companyName: 'Tasty Foods Ltd',
  location: 'Warehouse',
  reviewPeriodMonths: 6,
  hazards: [
    {
      id: 'h1',
      hazard: 'Moving vehicles',
      personsAtRisk: 'Young person',
      existingControls: 'Keep a clear distance.',
      furtherActions: '',
      initialRating: { likelihood: 4, severity: 3 },
      residualRating: null
    }
  ]
}

const UPDATED_AT = '2026-01-01T00:00:00.000Z'
const QUESTION = {
  id: 'q1',
  question: 'What must you keep?',
  options: ['Distance', 'Nothing'],
  answer: 'Distance'
}

function request(method: string, body: unknown) {
  return new NextRequest('http://localhost/api/customer/admin/x/copy_1', {
    method,
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' }
  })
}

const params = { params: Promise.resolve({ id: 'copy_1' }) }

function put(body: Record<string, unknown>) {
  return PUT(
    request('PUT', {
      title: 'Work Experience',
      content: CONTENT,
      questions: null,
      updatedAt: UPDATED_AT,
      ...body
    }),
    params
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetServerSession.mockResolvedValue(CUSTOMER_ADMIN)
  mockGetById.mockResolvedValue(COMPANY_RA)
  mockUpdate.mockResolvedValue(true)
  mockSave.mockResolvedValue({ ok: true, updatedAt: UPDATED_AT })
})

describe('PUT risk assessment', () => {
  it('saves valid content for the signed-in company', async () => {
    const res = await put({ questions: [QUESTION] })

    expect(res.status).toBe(200)
    expect(mockSave).toHaveBeenCalledWith(
      'copy_1',
      'company_1',
      { title: 'Work Experience', content: CONTENT, questions: [QUESTION] },
      UPDATED_AT
    )
  })

  it.each([
    ['content that is not the RA shape', { hazards: [{ id: 'h1' }] }],
    [
      'a rating outside 1–5',
      {
        hazards: [
          {
            ...CONTENT.hazards[0],
            initialRating: { likelihood: 6, severity: 3 }
          }
        ]
      }
    ],
    ['an invalid review period', { reviewPeriodMonths: 0 }],
    ['oversized text', { notes: 'x'.repeat(400_000), reference: 'R' }],
    ['oversized notices', { notices: ['x'.repeat(400_000)] }]
  ])('rejects %s', async (_name, change) => {
    const res = await put({ content: { ...CONTENT, ...change } })

    expect(res.status).toBe(400)
    expect(mockSave).not.toHaveBeenCalled()
  })

  it('does not let a null body clear a risk assessment', async () => {
    expect((await put({ content: null })).status).toBe(400)
    expect(mockSave).not.toHaveBeenCalled()
  })

  it.each([
    ['one option', { options: ['Distance'] }],
    ['repeated options', { options: ['Distance', 'Distance'] }],
    ['an empty option', { options: ['Distance', ' '] }],
    ['an answer that is not an option', { answer: 'Other' }],
    ['no question text', { question: '' }],
    ['no id', { id: 5 }]
  ])('rejects a question with %s', async (_name, change) => {
    const res = await put({ questions: [{ ...QUESTION, ...change }] })

    expect(res.status).toBe(400)
    expect(mockSave).not.toHaveBeenCalled()
  })

  it.each([
    ['title', { title: ' ' }],
    ['updatedAt', { updatedAt: 'yesterday' }]
  ])('rejects a bad %s', async (_name, change) => {
    expect((await put(change)).status).toBe(400)
    expect(mockSave).not.toHaveBeenCalled()
  })

  it.each([
    ['conflict', 409],
    ['not-found', 404]
  ])('answers %s with %i', async (reason, status) => {
    mockSave.mockResolvedValue({ ok: false, reason })
    expect((await put({})).status).toBe(status)
  })
})

describe('the template route and risk assessments', () => {
  it('no longer finds one', async () => {
    const res = await PATCH(
      request('PATCH', { riskAssessment: CONTENT }),
      params
    )

    expect(res.status).toBe(404)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it.each([CONTENT, null])(
    'rejects risk assessment content on another template',
    async (riskAssessment) => {
      mockGetById.mockResolvedValue({ ...COMPANY_RA, sourceType: 'form' })

      const res = await PATCH(request('PATCH', { riskAssessment }), params)

      expect(res.status).toBe(400)
      expect(mockUpdate).not.toHaveBeenCalled()
    }
  )
})

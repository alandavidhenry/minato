import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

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

function patch(body: unknown) {
  return PATCH(
    new NextRequest('http://localhost/api/customer/admin/templates/copy_1', {
      method: 'PATCH',
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json' }
    }),
    { params: Promise.resolve({ id: 'copy_1' }) }
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetServerSession.mockResolvedValue(CUSTOMER_ADMIN)
  mockGetById.mockResolvedValue(COMPANY_RA)
  mockUpdate.mockResolvedValue(true)
})

describe('PATCH risk assessment content', () => {
  it('saves valid content and keeps the review period column in step', async () => {
    const res = await patch({
      title: 'Work Experience',
      riskAssessment: CONTENT
    })

    expect(res.status).toBe(200)
    expect(mockUpdate).toHaveBeenCalledWith(
      'copy_1',
      expect.objectContaining({
        title: 'Work Experience',
        riskAssessment: CONTENT,
        reviewPeriodMonths: 6
      }),
      'user_1'
    )
  })

  it('rejects content that does not match the RA shape', async () => {
    const res = await patch({
      riskAssessment: { ...CONTENT, hazards: [{ id: 'h1' }] }
    })

    expect(res.status).toBe(400)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('rejects a rating outside 1–5', async () => {
    const hazards = [
      {
        ...CONTENT.hazards[0],
        initialRating: { likelihood: 6, severity: 3 }
      }
    ]
    const res = await patch({ riskAssessment: { ...CONTENT, hazards } })

    expect(res.status).toBe(400)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('rejects an invalid review period in the content', async () => {
    const res = await patch({
      riskAssessment: { ...CONTENT, reviewPeriodMonths: 0 }
    })

    expect(res.status).toBe(400)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('rejects risk assessment content on a template that is not an RA', async () => {
    mockGetById.mockResolvedValue({ ...COMPANY_RA, sourceType: 'form' })

    const res = await patch({ riskAssessment: CONTENT })

    expect(res.status).toBe(400)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('does not let a null RA body clear a risk assessment', async () => {
    const res = await patch({ riskAssessment: null })

    expect(res.status).toBe(400)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('returns 404 for a template owned by another company', async () => {
    mockGetById.mockResolvedValue({
      ...COMPANY_RA,
      ownerCompanyId: 'company_9'
    })

    const res = await patch({ riskAssessment: CONTENT })

    expect(res.status).toBe(404)
    expect(mockUpdate).not.toHaveBeenCalled()
  })
})

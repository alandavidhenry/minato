import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET, POST } from '../customer/admin/risk-assessments/route'

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))

const { mockListOwn, mockGetById, mockCreate, mockCopies } = vi.hoisted(() => ({
  mockCopies: vi.fn(),
  mockListOwn: vi.fn(),
  mockGetById: vi.fn(),
  mockCreate: vi.fn()
}))
vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: mockGetById,
  createDocumentTemplate: mockCreate
}))
vi.mock('@/lib/company-risk-assessments', () => ({
  listCompanyRiskAssessments: mockListOwn,
  countLibraryCopies: mockCopies
}))

const { mockGetCompany } = vi.hoisted(() => ({ mockGetCompany: vi.fn() }))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: mockGetCompany
}))

const CUSTOMER_ADMIN = {
  user: {
    id: 'user_1',
    roles: ['Customer Admin'],
    customerCompanyId: 'company_1'
  }
}
const CUSTOMER_USER = {
  user: {
    id: 'user_2',
    roles: ['Customer User'],
    customerCompanyId: 'company_1'
  }
}

const LIBRARY_RA = {
  id: 'RA762',
  title: 'Work Experience',
  sourceType: 'risk-assessment',
  ownerCompanyId: null,
  approvalStatus: 'approved',
  category: 'Risk Assessment',
  riskAssessment: {
    reference: 'RA762',
    processOrActivity: 'Work Experience',
    notices: [],
    notes: '',
    hazards: [
      {
        id: 'h1',
        hazard: 'Moving vehicles',
        personsAtRisk: 'Young person',
        existingControls: 'Keep a clear distance.',
        furtherActions: ''
      }
    ],
    reviewPeriodMonths: 24
  }
}

const FORM_LIBRARY = {
  id: 'form_1',
  title: 'Site induction',
  sourceType: 'form',
  ownerCompanyId: null,
  approvalStatus: 'approved'
}

const PENDING_LIBRARY_RA = {
  ...LIBRARY_RA,
  id: 'RA999',
  approvalStatus: 'pending-review'
}

function post(body: unknown) {
  return new NextRequest(
    'http://localhost/api/customer/admin/risk-assessments',
    {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json' }
    }
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetServerSession.mockResolvedValue(CUSTOMER_ADMIN)
  mockListOwn.mockResolvedValue([{ id: 'copy_1' }])
  mockGetCompany.mockResolvedValue({ id: 'company_1', name: 'Tasty Foods Ltd' })
  mockCopies.mockResolvedValue(0)
})

describe('GET /api/customer/admin/risk-assessments', () => {
  it('returns 403 for Customer Users', async () => {
    mockGetServerSession.mockResolvedValue(CUSTOMER_USER)
    const res = await GET()
    expect(res.status).toBe(403)
  })

  it('lists only this company’s risk assessments as copies', async () => {
    const res = await GET()
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(mockListOwn).toHaveBeenCalledWith('company_1')
    expect(body.copies.map((t: { id: string }) => t.id)).toEqual(['copy_1'])
  })
})

describe('POST /api/customer/admin/risk-assessments', () => {
  it('returns 403 for Customer Users', async () => {
    mockGetServerSession.mockResolvedValue(CUSTOMER_USER)
    const res = await POST(post({ libraryId: 'RA762' }))
    expect(res.status).toBe(403)
    expect(mockCreate).not.toHaveBeenCalled()
  })

  it('returns 400 when libraryId is missing', async () => {
    const res = await POST(post({}))
    expect(res.status).toBe(400)
  })

  it('returns 404 for a library id that is not an approved library RA', async () => {
    mockGetById.mockResolvedValue(FORM_LIBRARY)
    expect((await POST(post({ libraryId: 'form_1' }))).status).toBe(404)

    mockGetById.mockResolvedValue(PENDING_LIBRARY_RA)
    expect((await POST(post({ libraryId: 'RA999' }))).status).toBe(404)

    mockGetById.mockResolvedValue({
      ...LIBRARY_RA,
      ownerCompanyId: 'company_9'
    })
    expect((await POST(post({ libraryId: 'RA762' }))).status).toBe(404)

    expect(mockCreate).not.toHaveBeenCalled()
  })

  it('creates an unrated company copy owned by the admin’s company', async () => {
    mockGetById.mockResolvedValue(LIBRARY_RA)
    mockCreate.mockResolvedValue({ id: 'copy_new' })

    const res = await POST(post({ libraryId: 'RA762' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.id).toBe('copy_new')
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Work Experience',
        ownerCompanyId: 'company_1',
        category: 'Risk Assessment',
        sourceType: 'risk-assessment',
        copiedFromId: 'RA762',
        reviewOwnerId: 'user_1',
        reviewPeriodMonths: 24,
        riskAssessment: expect.objectContaining({
          companyName: 'Tasty Foods Ltd',
          location: null,
          assessment: null,
          hazards: [
            expect.objectContaining({
              id: 'h1',
              initialRating: null,
              residualRating: null
            })
          ]
        })
      })
    )
  })

  it.each([
    ['trial', 9, 200],
    ['trial', 10, 403],
    ['full', 500, 200]
  ])('on %s with %i library copies answers %i', async (plan, held, status) => {
    mockGetServerSession.mockResolvedValue(CUSTOMER_ADMIN)
    mockGetCompany.mockResolvedValue({ name: 'Acme', plan })
    mockGetById.mockResolvedValue(LIBRARY_RA)
    mockCreate.mockResolvedValue({ id: 'new' })
    mockCopies.mockResolvedValue(held)
    expect((await POST(post({ libraryId: 'RA762' }))).status).toBe(status)
    expect(mockCreate).toHaveBeenCalledTimes(status === 200 ? 1 : 0)
  })

  it('starts a blank draft at the library limit', async () => {
    mockGetServerSession.mockResolvedValue(CUSTOMER_ADMIN)
    mockGetCompany.mockResolvedValue({ name: 'Acme', plan: 'trial' })
    mockCreate.mockResolvedValue({ id: 'new' })
    mockCopies.mockResolvedValue(10)
    expect((await POST(post({ title: 'Ours' }))).status).toBe(200)
  })

  it('starts a blank draft from a title', async () => {
    mockCreate.mockResolvedValue({ id: 'blank_new' })

    const res = await POST(post({ title: '  Loading bay  ' }))

    expect(await res.json()).toEqual({ id: 'blank_new' })
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Loading bay',
        ownerCompanyId: 'company_1',
        sourceType: 'risk-assessment',
        reviewPeriodMonths: 12,
        riskAssessment: expect.objectContaining({
          processOrActivity: 'Loading bay',
          companyName: 'Tasty Foods Ltd',
          hazards: [],
          assessment: null
        })
      })
    )
  })

  it('returns 500 when the copy cannot be saved', async () => {
    mockGetById.mockResolvedValue(LIBRARY_RA)
    mockCreate.mockResolvedValue(null)

    expect((await POST(post({ libraryId: 'RA762' }))).status).toBe(500)
  })
})

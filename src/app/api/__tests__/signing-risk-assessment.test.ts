// Signing a risk assessment: what the signer is sent, what they may sign and
// what goes into the signed PDF. Uses the real assignment queries over a mocked
// Prisma, so the JSON checks cover the whole path.
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { generateCompletionPDF } from '@/lib/pdf/completion-pdf'

import { POST as completeCustomer } from '../customer/assignments/[id]/complete/route'
import { GET as getCustomer } from '../customer/assignments/[id]/route'
import {
  GET as getKioskDocument,
  POST as completeKiosk
} from '../signoff/[companyId]/[assignmentId]/route'
import { GET as getKioskList } from '../signoff/[companyId]/route'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  findUnique: vi.fn(),
  findMany: vi.fn(),
  company: vi.fn(),
  template: vi.fn(),
  user: vi.fn(),
  noEmailUsers: vi.fn(),
  createRecord: vi.fn(),
  generatePdf: vi.fn()
}))

vi.mock('@/lib/prisma', () => ({
  default: {
    assignment: { findUnique: mocks.findUnique, findMany: mocks.findMany }
  }
}))
vi.mock('@/lib/session', () => ({ getServerSession: mocks.session }))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: mocks.company
}))
vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: mocks.template
}))
vi.mock('@/lib/user-database', () => ({
  getUserById: mocks.user,
  getNoEmailUsersByCompany: mocks.noEmailUsers,
  verifyPasswordById: vi.fn(async () => true)
}))
vi.mock('@/lib/completion-records', () => ({
  createCompletionRecord: mocks.createRecord,
  updateCompletionBlobPath: vi.fn(),
  getCompletionsForUser: vi.fn(async () => [])
}))
vi.mock('@/lib/pdf/completion-pdf', () => ({
  generateCompletionPDF: mocks.generatePdf
}))
vi.mock('@azure/storage-blob', () => ({
  BlobServiceClient: {
    fromConnectionString: () => ({
      getContainerClient: () => ({
        getBlockBlobClient: () => ({ uploadData: vi.fn() })
      })
    })
  }
}))

const SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

const CONTENT = {
  processOrActivity: 'Forklift loading',
  notices: [],
  hazards: [],
  assessment: {
    assessedById: 'user_assessor',
    assessedByName: 'Sam Lee',
    assessedAt: '2026-12-01T09:00:00.000Z'
  }
}

const NOT_READY = 'This risk assessment is not ready to sign.'
const UPDATED = 'This document has been updated. Please read the new version.'

function row(
  template: Record<string, unknown> = {},
  assignment: Record<string, unknown> = {}
) {
  return {
    id: 'asgn_1',
    templateId: 'tmpl_1',
    customerCompanyId: 'co_1',
    userId: null,
    dueDate: null,
    targetJobRoles: null,
    templateVersion: 1,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    autoEnroll: false,
    recurrenceMonths: null,
    cycle: 1,
    ...assignment,
    template: {
      id: 'tmpl_1',
      title: 'Forklift RA',
      description: null,
      blobPath: null,
      formSchema: null,
      questions: [
        { id: 'q1', question: 'Q?', options: ['A', 'B'], answer: 'B' }
      ],
      sourceType: 'risk-assessment',
      uploadMode: null,
      sourceDocBlobPath: null,
      sourceDocFileName: null,
      reviewDueAt: new Date('2028-03-04T00:00:00Z'),
      version: 3,
      riskAssessment: CONTENT,
      ...template
    }
  }
}

const params = <T>(value: T) => ({ params: Promise.resolve(value) })

function post(body: object) {
  return new NextRequest('http://localhost/api/x', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
}

const readCustomer = () =>
  getCustomer(
    new NextRequest('http://localhost/api/x'),
    params({ id: 'asgn_1' })
  )

const readKiosk = (workerId = 'worker_1') =>
  getKioskDocument(
    new NextRequest(`http://localhost/api/x?workerId=${workerId}`),
    params({ companyId: 'co_1', assignmentId: 'asgn_1' })
  )

const signCustomer = (extra: object = {}) =>
  completeCustomer(
    post({
      declarationName: 'Jane Smith',
      signatureDataUrl: SIGNATURE,
      currentPassword: 'pw',
      answers: [{ id: 'q1', answer: 'B' }],
      ...extra
    }),
    params({ id: 'asgn_1' })
  )

const signKiosk = (extra: object = {}) =>
  completeKiosk(
    post({
      workerId: 'worker_1',
      declarationName: 'Bob',
      signatureDataUrl: SIGNATURE,
      answers: [{ id: 'q1', answer: 'B' }],
      ...extra
    }),
    params({ companyId: 'co_1', assignmentId: 'asgn_1' })
  )

const customerSession = {
  user: {
    id: 'user_1',
    name: 'Jane Smith',
    roles: ['Customer User'],
    customerCompanyId: 'co_1'
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.findUnique.mockResolvedValue(row())
  mocks.company.mockResolvedValue({ id: 'co_1', name: 'Acme Ltd' })
  mocks.template.mockResolvedValue({ questions: row().template.questions })
  const worker = {
    id: 'worker_1',
    email: null,
    displayName: 'Bob',
    customerCompanyId: 'co_1'
  }
  mocks.user.mockResolvedValue(worker)
  mocks.noEmailUsers.mockResolvedValue([worker])
  mocks.createRecord.mockResolvedValue({
    id: 'rec_1',
    signedAt: '2026-12-31T10:00:00.000Z'
  })
  mocks.generatePdf.mockResolvedValue(Buffer.from('pdf'))
})

describe('customer: reading', () => {
  beforeEach(() => {
    mocks.session.mockResolvedValue(customerSession)
  })

  it('sends the completed risk assessment and current version', async () => {
    const res = await readCustomer()
    const text = await res.text()
    const body = JSON.parse(text)

    expect(body.templateVersion).toBe(3)
    expect(body.assignment.template.riskAssessment).toEqual(CONTENT)
    expect(body.assignment.template.reviewDueAt).toBe(
      '2028-03-04T00:00:00.000Z'
    )
    expect(text).not.toContain('"answer"')
    expect(
      mocks.findUnique.mock.calls[0][0].include.template.select
    ).not.toHaveProperty('riskAssessmentDraft')
  })

  it('never sends content that has not been completed', async () => {
    mocks.findUnique.mockResolvedValue(
      row({ riskAssessment: { ...CONTENT, assessment: null } })
    )
    const body = await (await readCustomer()).json()
    expect(body.assignment.template.riskAssessment).toBeNull()
  })

  it('returns 404 for another person individual assignment', async () => {
    mocks.findUnique.mockResolvedValue(row({}, { userId: 'user_2' }))
    expect((await readCustomer()).status).toBe(404)
  })

  it('returns the signer own individual assignment', async () => {
    mocks.findUnique.mockResolvedValue(row({}, { userId: 'user_1' }))
    expect((await readCustomer()).status).toBe(200)
  })
})

describe('kiosk: reading', () => {
  beforeEach(() => {
    mocks.session.mockResolvedValue(null)
  })

  it('sends the document without answers, draft or assessor id', async () => {
    const res = await readKiosk()
    const text = await res.text()
    const body = JSON.parse(text)

    expect(res.status).toBe(200)
    expect(body.templateVersion).toBe(3)
    expect(
      body.assignment.template.riskAssessment.assessment.assessedByName
    ).toBe('Sam Lee')
    expect(text).not.toContain('user_assessor')
    expect(text).not.toContain('"answer"')
    expect(text).not.toContain('co_1')
  })

  it('sends no answers in the worker list', async () => {
    mocks.findMany.mockResolvedValueOnce([row()]).mockResolvedValueOnce([])
    const res = await getKioskList(
      new NextRequest('http://localhost/api/x'),
      params({ companyId: 'co_1' })
    )
    const text = await res.text()
    expect(text).toContain('"options"')
    expect(text).not.toContain('"answer"')
  })

  it('refuses a signed-in user', async () => {
    mocks.session.mockResolvedValue(customerSession)
    expect((await readKiosk()).status).toBe(403)
  })

  it('refuses a worker from another company', async () => {
    mocks.user.mockResolvedValue({
      id: 'worker_1',
      email: null,
      customerCompanyId: 'co_2'
    })
    expect((await readKiosk()).status).toBe(403)
  })

  it('returns 404 for another worker assignment', async () => {
    mocks.findUnique.mockResolvedValue(row({}, { userId: 'worker_2' }))
    expect((await readKiosk()).status).toBe(404)
  })

  it('returns 404 for another company assignment', async () => {
    mocks.findUnique.mockResolvedValue(row({}, { customerCompanyId: 'co_2' }))
    expect((await readKiosk()).status).toBe(404)
  })
})

describe.each([
  ['customer', signCustomer, customerSession],
  ['kiosk', signKiosk, null]
])('%s: signing a risk assessment', (_name, sign, session) => {
  beforeEach(() => {
    mocks.session.mockResolvedValue(session)
  })

  it.each([null, { ...CONTENT, assessment: null }])(
    'refuses one that is not completed (%#)',
    async (riskAssessment) => {
      mocks.findUnique.mockResolvedValue(row({ riskAssessment }))
      const res = await sign()
      expect(res.status).toBe(409)
      expect((await res.json()).error).toBe(NOT_READY)
      expect(mocks.createRecord).not.toHaveBeenCalled()
    }
  )

  it('refuses a version the signer did not read', async () => {
    const res = await sign({ templateVersion: 2 })
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: UPDATED, versionError: true })
    expect(mocks.createRecord).not.toHaveBeenCalled()
  })

  it.each([{ templateVersion: 3 }, {}])(
    'puts the risk assessment in the signed PDF (%o)',
    async (extra) => {
      expect((await sign(extra)).status).toBe(200)
      expect(generateCompletionPDF).toHaveBeenCalledWith(
        expect.objectContaining({
          riskAssessment: {
            content: CONTENT,
            version: 3,
            reviewDueAt: '2028-03-04T00:00:00.000Z'
          }
        })
      )
    }
  )

  it('adds no risk assessment for other types', async () => {
    mocks.findUnique.mockResolvedValue(
      row({ sourceType: 'form', riskAssessment: null })
    )
    expect((await sign()).status).toBe(200)
    expect(mocks.generatePdf.mock.calls[0][0].riskAssessment).toBeUndefined()
  })

  it('still records the completion when the PDF fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.generatePdf.mockRejectedValue(new Error('boom'))
    expect((await sign()).status).toBe(200)
    expect(mocks.createRecord).toHaveBeenCalled()
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })
})

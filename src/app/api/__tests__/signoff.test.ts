import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as completeKiosk } from '../signoff/[companyId]/[assignmentId]/route'
import { GET as getKioskData } from '../signoff/[companyId]/route'

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))

const { mockGetCompanyById } = vi.hoisted(() => ({
  mockGetCompanyById: vi.fn()
}))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: mockGetCompanyById
}))

const { mockGetNoEmailUsersByCompany, mockGetUserById } = vi.hoisted(() => ({
  mockGetNoEmailUsersByCompany: vi.fn(),
  mockGetUserById: vi.fn()
}))
vi.mock('@/lib/user-database', () => ({
  getNoEmailUsersByCompany: mockGetNoEmailUsersByCompany,
  getUserById: mockGetUserById
}))

const { mockGetAssignmentsForUser } = vi.hoisted(() => ({
  mockGetAssignmentsForUser: vi.fn()
}))

const { mockGetAssignmentWithTemplate } = vi.hoisted(() => ({
  mockGetAssignmentWithTemplate: vi.fn()
}))

const { mockGetDocumentTemplateById } = vi.hoisted(() => ({
  mockGetDocumentTemplateById: vi.fn()
}))

vi.mock('@/lib/assignments', () => ({
  getAssignmentsForUser: mockGetAssignmentsForUser,
  getAssignmentWithTemplate: mockGetAssignmentWithTemplate
}))

vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: mockGetDocumentTemplateById
}))

const {
  mockCreateCompletionRecord,
  mockUpdateBlobPath,
  mockGetCompletionsForUser
} = vi.hoisted(() => ({
  mockCreateCompletionRecord: vi.fn(),
  mockUpdateBlobPath: vi.fn(),
  mockGetCompletionsForUser: vi.fn()
}))
vi.mock('@/lib/completion-records', () => ({
  createCompletionRecord: mockCreateCompletionRecord,
  updateCompletionBlobPath: mockUpdateBlobPath,
  getCompletionsForUser: mockGetCompletionsForUser
}))

vi.mock('@/lib/pdf/completion-pdf', () => ({
  generateCompletionPDF: vi.fn().mockResolvedValue(Buffer.from('pdf'))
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
vi.mock('@/lib/version-manager', () => ({
  generateVersionId: () => 'v1'
}))

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const COMPANY = { id: 'co_1', name: 'Acme Ltd', folderPath: null }

const NO_EMAIL_WORKER = {
  id: 'worker_1',
  email: null,
  displayName: 'Bob',
  passwordHash: null,
  role: 'Customer User',
  jobRole: null,
  lineManagerId: 'mgr_1',
  createdAt: '2024-01-01T00:00:00.000Z',
  customerCompanyId: 'co_1'
}

const ASSIGNMENT = {
  id: 'asgn_1',
  templateId: 'tmpl_1',
  customerCompanyId: 'co_1',
  userId: null,
  dueDate: null,
  targetJobRoles: null,
  createdAt: '2024-01-01T00:00:00.000Z',
  template: {
    id: 'tmpl_1',
    title: 'Safety Doc',
    description: null,
    blobPath: null,
    formSchema: null,
    questions: null,
    reviewDueAt: '2027-01-01T00:00:00.000Z'
  }
}

const VALID_SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

const COMPLETION_RECORD = {
  id: 'rec_1',
  assignmentId: 'asgn_1',
  signedById: 'worker_1',
  signedAt: new Date().toISOString(),
  blobPath: null,
  formData: null
}

function makeGetRequest(companyId: string): NextRequest {
  return new NextRequest(`http://localhost/api/signoff/${companyId}`)
}

function makePostRequest(
  companyId: string,
  assignmentId: string,
  body: object,
  headers: Record<string, string> = {}
): NextRequest {
  return new NextRequest(
    `http://localhost/api/signoff/${companyId}/${assignmentId}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body)
    }
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetServerSession.mockResolvedValue(null)
  mockGetCompanyById.mockResolvedValue(COMPANY)
  mockGetNoEmailUsersByCompany.mockResolvedValue([NO_EMAIL_WORKER])
  mockGetAssignmentsForUser.mockResolvedValue([ASSIGNMENT])
  mockGetCompletionsForUser.mockResolvedValue([])
  mockGetUserById.mockResolvedValue(NO_EMAIL_WORKER)
  mockGetAssignmentWithTemplate.mockResolvedValue(ASSIGNMENT)
  mockGetDocumentTemplateById.mockResolvedValue({ questions: null })
  mockCreateCompletionRecord.mockResolvedValue(COMPLETION_RECORD)
  mockUpdateBlobPath.mockResolvedValue(undefined)
})

// ---------------------------------------------------------------------------
// GET /api/signoff/[companyId]
// ---------------------------------------------------------------------------

describe('GET /api/signoff/[companyId]', () => {
  it('returns company and workers with their assignments', async () => {
    const req = makeGetRequest('co_1')
    const res = await getKioskData(req, {
      params: Promise.resolve({ companyId: 'co_1' })
    })
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.company.name).toBe('Acme Ltd')
    expect(body.workers).toHaveLength(1)
    expect(body.workers[0].displayName).toBe('Bob')
    expect(body.workers[0].assignments).toHaveLength(1)
    expect(body.workers[0].assignments[0].template.title).toBe('Safety Doc')
    expect(body.workers[0].assignments[0].template.reviewDueAt).toBe(
      '2027-01-01T00:00:00.000Z'
    )
  })

  it('returns 404 when company not found', async () => {
    mockGetCompanyById.mockResolvedValue(null)
    const req = makeGetRequest('bad_co')
    const res = await getKioskData(req, {
      params: Promise.resolve({ companyId: 'bad_co' })
    })
    expect(res.status).toBe(404)
  })

  it('returns empty workers array when company has no no-email workers', async () => {
    mockGetNoEmailUsersByCompany.mockResolvedValue([])
    const req = makeGetRequest('co_1')
    const res = await getKioskData(req, {
      params: Promise.resolve({ companyId: 'co_1' })
    })
    const body = await res.json()
    expect(body.workers).toHaveLength(0)
  })

  it('excludes assignments the worker has already completed', async () => {
    mockGetCompletionsForUser.mockResolvedValue([
      { assignmentId: 'asgn_1', signedById: 'worker_1' }
    ])
    const req = makeGetRequest('co_1')
    const res = await getKioskData(req, {
      params: Promise.resolve({ companyId: 'co_1' })
    })
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.workers[0].assignments).toHaveLength(0)
  })

  it('returns verificationType null when no identity confirmation is set', async () => {
    const req = makeGetRequest('co_1')
    const res = await getKioskData(req, {
      params: Promise.resolve({ companyId: 'co_1' })
    })
    const body = await res.json()
    expect(body.workers[0].verificationType).toBeNull()
  })

  it('returns verificationType employeeNumber when set, preferred over dateOfBirth', async () => {
    mockGetNoEmailUsersByCompany.mockResolvedValue([
      { ...NO_EMAIL_WORKER, employeeNumber: 'EMP-1', dateOfBirth: '1990-01-01' }
    ])
    const req = makeGetRequest('co_1')
    const res = await getKioskData(req, {
      params: Promise.resolve({ companyId: 'co_1' })
    })
    const body = await res.json()
    expect(body.workers[0].verificationType).toBe('employeeNumber')
  })

  it('returns verificationType dateOfBirth when only that is set', async () => {
    mockGetNoEmailUsersByCompany.mockResolvedValue([
      { ...NO_EMAIL_WORKER, employeeNumber: null, dateOfBirth: '1990-01-01' }
    ])
    const req = makeGetRequest('co_1')
    const res = await getKioskData(req, {
      params: Promise.resolve({ companyId: 'co_1' })
    })
    const body = await res.json()
    expect(body.workers[0].verificationType).toBe('dateOfBirth')
  })
})

// ---------------------------------------------------------------------------
// POST /api/signoff/[companyId]/[assignmentId]
// ---------------------------------------------------------------------------

describe('POST /api/signoff/[companyId]/[assignmentId]', () => {
  it('records a kiosk completion for a no-email worker', async () => {
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.completion.id).toBe('rec_1')
    expect(mockCreateCompletionRecord).toHaveBeenCalledWith(
      expect.objectContaining({ signedById: 'worker_1' })
    )
  })

  it('captures the signer IP and user-agent from request headers', async () => {
    const req = makePostRequest(
      'co_1',
      'asgn_1',
      {
        workerId: 'worker_1',
        declarationName: 'Bob Smith',
        signatureDataUrl: VALID_SIGNATURE
      },
      {
        'x-forwarded-for': '203.0.113.5, 10.0.0.1',
        'user-agent': 'KioskBrowser/1.0'
      }
    )
    await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(mockCreateCompletionRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        signerIp: '203.0.113.5',
        signerUserAgent: 'KioskBrowser/1.0'
      })
    )
  })

  it('returns 400 when identity verification value is missing for a worker with an employee number set', async () => {
    mockGetUserById.mockResolvedValue({
      ...NO_EMAIL_WORKER,
      employeeNumber: 'EMP-1'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.verificationError).toBe(true)
    expect(mockCreateCompletionRecord).not.toHaveBeenCalled()
  })

  it('returns 403 when the employee number does not match', async () => {
    mockGetUserById.mockResolvedValue({
      ...NO_EMAIL_WORKER,
      employeeNumber: 'EMP-1'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE,
      verificationValue: 'EMP-2'
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(403)
    expect((await res.json()).verificationError).toBe(true)
    expect(mockCreateCompletionRecord).not.toHaveBeenCalled()
  })

  it('accepts a matching employee number case-insensitively', async () => {
    mockGetUserById.mockResolvedValue({
      ...NO_EMAIL_WORKER,
      employeeNumber: 'EMP-1'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE,
      verificationValue: '  emp-1  '
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(200)
  })

  it('accepts a matching date of birth when no employee number is set', async () => {
    mockGetUserById.mockResolvedValue({
      ...NO_EMAIL_WORKER,
      employeeNumber: null,
      dateOfBirth: '1990-01-01'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE,
      verificationValue: '1990-01-01'
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(200)
  })

  it('returns 403 when the date of birth does not match', async () => {
    mockGetUserById.mockResolvedValue({
      ...NO_EMAIL_WORKER,
      employeeNumber: null,
      dateOfBirth: '1990-01-01'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE,
      verificationValue: '1991-01-01'
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(403)
    expect(mockCreateCompletionRecord).not.toHaveBeenCalled()
  })

  it('returns 400 when signatureDataUrl is missing', async () => {
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith'
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/signature is required/i)
    expect(mockCreateCompletionRecord).not.toHaveBeenCalled()
  })

  it('returns 400 when signatureDataUrl is not a valid PNG data URL', async () => {
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: 'not-a-data-url'
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/signature is required/i)
  })

  it('returns 400 when number/select/file fields are missing, but not the section heading', async () => {
    mockGetAssignmentWithTemplate.mockResolvedValue({
      ...ASSIGNMENT,
      template: {
        ...ASSIGNMENT.template,
        formSchema: [
          {
            id: 'heading',
            label: 'Section A',
            type: 'section',
            required: false
          },
          {
            id: 'weight',
            label: 'Load weight (kg)',
            type: 'number',
            required: true
          },
          {
            id: 'severity',
            label: 'Severity',
            type: 'select',
            required: true,
            options: ['Low', 'High']
          },
          { id: 'photo', label: 'Hazard photo', type: 'file', required: true }
        ]
      }
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error).toMatch(/Load weight \(kg\)/)
    expect(body.error).toMatch(/Severity/)
    expect(body.error).toMatch(/Hazard photo/)
    expect(body.error).not.toMatch(/Section A/)
  })

  it('returns 400 when declarationName is missing', async () => {
    const req = makePostRequest('co_1', 'asgn_1', { workerId: 'worker_1' })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/declaration name/i)
  })

  it('returns 400 when declarationName is blank whitespace', async () => {
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: '   '
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/declaration name/i)
  })

  it('returns 400 when workerId is missing', async () => {
    const req = makePostRequest('co_1', 'asgn_1', {})
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(400)
  })

  it('returns 403 when worker is not a no-email user', async () => {
    // Worker has an email → not eligible for kiosk
    mockGetUserById.mockResolvedValue({
      ...NO_EMAIL_WORKER,
      email: 'hasEmail@co.com'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(403)
  })

  it('returns 403 when worker belongs to a different company', async () => {
    mockGetUserById.mockResolvedValue({
      ...NO_EMAIL_WORKER,
      customerCompanyId: 'other_co'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(403)
  })

  it('returns 404 when assignment belongs to a different company', async () => {
    mockGetAssignmentWithTemplate.mockResolvedValue({
      ...ASSIGNMENT,
      customerCompanyId: 'other_co'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(404)
  })

  it('returns 404 when individual assignment does not belong to this worker', async () => {
    mockGetAssignmentWithTemplate.mockResolvedValue({
      ...ASSIGNMENT,
      userId: 'other_worker'
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(404)
  })

  it('returns 400 on incorrect comprehension answers', async () => {
    mockGetDocumentTemplateById.mockResolvedValue({
      questions: [
        { id: 'q1', question: 'Q?', options: ['A', 'B'], answer: 'A' }
      ]
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      answers: [{ id: 'q1', answer: 'B' }],
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    const body = await res.json()
    expect(res.status).toBe(400)
    expect(body.failedQuestionIds).toContain('q1')
  })

  it('accepts correct comprehension answers', async () => {
    mockGetDocumentTemplateById.mockResolvedValue({
      questions: [
        { id: 'q1', question: 'Q?', options: ['A', 'B'], answer: 'A' }
      ]
    })
    const req = makePostRequest('co_1', 'asgn_1', {
      workerId: 'worker_1',
      answers: [{ id: 'q1', answer: 'A' }],
      declarationName: 'Bob Smith',
      signatureDataUrl: VALID_SIGNATURE
    })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(200)
  })

  it('returns 404 when company not found', async () => {
    mockGetCompanyById.mockResolvedValue(null)
    const req = makePostRequest('bad_co', 'asgn_1', { workerId: 'worker_1' })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'bad_co', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(404)
  })

  it('returns 403 when request comes from an authenticated session', async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: 'user_1' } })
    const req = makePostRequest('co_1', 'asgn_1', { workerId: 'worker_1' })
    const res = await completeKiosk(req, {
      params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' })
    })
    expect(res.status).toBe(403)
  })
})

describe('kiosk sign-off file ownership', () => {
  const ASSIGNMENT_WITH_FILE = {
    ...ASSIGNMENT,
    template: {
      ...ASSIGNMENT.template,
      formSchema: [
        { id: 'photo', label: 'Hazard photo', type: 'file', required: true }
      ]
    }
  }

  function send(blobPath: string) {
    return completeKiosk(
      makePostRequest('co_1', 'asgn_1', {
        workerId: 'worker_1',
        declarationName: 'Bob Smith',
        signatureDataUrl: VALID_SIGNATURE,
        formData: { photo: { blobPath, fileName: 'a.png' } }
      }),
      { params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' }) }
    )
  }

  beforeEach(() => {
    mockGetAssignmentWithTemplate.mockResolvedValue(ASSIGNMENT_WITH_FILE)
  })

  it('refuses a file that another worker uploaded', async () => {
    const res = await send('form-uploads/asgn_1/worker_2/photo-1-a.png')
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('Invalid file for: Hazard photo')
    expect(mockCreateCompletionRecord).not.toHaveBeenCalled()
  })

  it('accepts the worker own upload', async () => {
    const res = await send('form-uploads/asgn_1/worker_1/photo-1-a.png')
    expect(res.status).toBe(200)
  })
})

describe('kiosk for suspended companies and deactivated workers', () => {
  const DEACTIVATED = {
    ...NO_EMAIL_WORKER,
    deactivatedAt: '2026-01-01T00:00:00.000Z'
  }
  const list = () =>
    getKioskData(makeGetRequest('co_1'), {
      params: Promise.resolve({ companyId: 'co_1' })
    })
  const sign = () =>
    completeKiosk(
      makePostRequest('co_1', 'asgn_1', {
        workerId: 'worker_1',
        declarationName: 'Bob Smith',
        signatureDataUrl: VALID_SIGNATURE
      }),
      { params: Promise.resolve({ companyId: 'co_1', assignmentId: 'asgn_1' }) }
    )

  it('hides a suspended company', async () => {
    mockGetCompanyById.mockResolvedValue({ ...COMPANY, status: 'suspended' })
    for (const res of [await list(), await sign()]) {
      expect(res.status).toBe(404)
      expect((await res.json()).error).toBe('Company not found')
    }
    expect(mockGetNoEmailUsersByCompany).not.toHaveBeenCalled()
    expect(mockCreateCompletionRecord).not.toHaveBeenCalled()
  })

  it('leaves deactivated workers out of the list', async () => {
    mockGetNoEmailUsersByCompany.mockResolvedValue([DEACTIVATED])
    expect((await (await list()).json()).workers).toEqual([])
  })

  it('refuses a deactivated worker signing', async () => {
    mockGetUserById.mockResolvedValue(DEACTIVATED)
    const res = await sign()
    expect(res.status).toBe(403)
    expect((await res.json()).error).toBe(
      'Worker not found or not eligible for kiosk sign-off'
    )
    expect(mockCreateCompletionRecord).not.toHaveBeenCalled()
  })
})

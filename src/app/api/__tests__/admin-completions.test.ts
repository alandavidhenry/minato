import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as listTemplateCompletions } from '../admin/companies/[id]/completions/[templateId]/route'
import { GET as listCompanyCompletions } from '../admin/companies/[id]/completions/route'
import { GET as downloadCompletion } from '../admin/completions/[id]/download/route'
import { GET as downloadCompletionFile } from '../admin/completions/[id]/files/[fieldId]/route'
import { DELETE as deleteCompletion } from '../admin/completions/[id]/route'
import { GET as listCompanies } from '../admin/completions/route'

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))

const {
  mockGetCompanies,
  mockGetGroups,
  mockGetTemplateCompletionSummary,
  mockGetById,
  mockDelete
} = vi.hoisted(() => ({
  mockGetCompanies: vi.fn(),
  mockGetGroups: vi.fn(),
  mockGetTemplateCompletionSummary: vi.fn(),
  mockGetById: vi.fn(),
  mockDelete: vi.fn()
}))
vi.mock('@/lib/completion-records', () => ({
  getCompaniesWithCompletions: mockGetCompanies,
  getCompletionGroupsByCompany: mockGetGroups,
  getTemplateCompletionSummaryForCompany: mockGetTemplateCompletionSummary,
  getCompletionById: mockGetById,
  deleteCompletionRecord: mockDelete
}))

const { mockGenerateSasToken, mockDeleteBlob } = vi.hoisted(() => ({
  mockGenerateSasToken: vi.fn(),
  mockDeleteBlob: vi.fn()
}))
vi.mock('@/lib/storage', () => ({
  generateSasToken: mockGenerateSasToken,
  deleteBlob: mockDeleteBlob
}))

const { mockGetAdminTenantId, mockGetCompletionRetentionYears } = vi.hoisted(
  () => ({
    mockGetAdminTenantId: vi.fn(),
    mockGetCompletionRetentionYears: vi.fn()
  })
)
vi.mock('@/lib/user-database', () => ({
  getAdminTenantId: mockGetAdminTenantId,
  getCompletionRetentionYears: mockGetCompletionRetentionYears
}))

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const ADMIN_SESSION = { user: { id: 'admin_1', roles: ['Platform Admin'] } }
const NON_ADMIN_SESSION = { user: { id: 'user_1', roles: ['Customer User'] } }

const BASE_COMPANY = {
  id: 'company_123',
  name: 'Acme Farm',
  completionCount: 3
}

const BASE_GROUP = {
  templateId: 'template_123',
  template: { id: 'template_123', title: 'Farmyard Safety Checklist' },
  completionCount: 2,
  lastCompletedAt: '2024-01-01T00:00:00.000Z',
  dueDate: null,
  isOverdue: false,
  outstandingCount: 0
}

const BASE_STATUS_SUMMARY = {
  templateTitle: 'Farmyard Safety Checklist',
  dueDate: null,
  isOverdue: false,
  completedRecords: [
    {
      id: 'record_123',
      signedAt: '2024-01-01T00:00:00.000Z',
      blobPath: 'completions/record_123.pdf',
      signer: {
        id: 'user_123',
        displayName: 'Jane Smith',
        email: 'jane@example.com'
      }
    }
  ],
  outstandingUsers: []
}

const BASE_COMPLETION = {
  id: 'record_123',
  signedAt: '2024-01-01T00:00:00.000Z',
  blobPath: 'completions/record_123.pdf',
  signer: {
    id: 'user_123',
    displayName: 'Jane Smith',
    email: 'jane@example.com'
  }
}

function idParams(id: string) {
  return { params: Promise.resolve({ id }) }
}

function fileFieldParams(id: string, fieldId: string) {
  return { params: Promise.resolve({ id, fieldId }) }
}

function companyParams(id: string) {
  return { params: Promise.resolve({ id }) }
}

function templateParams(id: string, templateId: string) {
  return { params: Promise.resolve({ id, templateId }) }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetCompanies.mockResolvedValue([])
  mockGetGroups.mockResolvedValue([])
  mockGetTemplateCompletionSummary.mockResolvedValue(null)
  mockGetById.mockResolvedValue(null)
  mockDelete.mockResolvedValue(true)
  mockGenerateSasToken.mockResolvedValue('https://blob.example.com/sas-url')
  mockDeleteBlob.mockResolvedValue(undefined)
  mockGetAdminTenantId.mockResolvedValue('tenant_1')
  // Retention 0 years = never blocks deletion, so pre-existing tests that
  // don't care about retention keep passing unchanged.
  mockGetCompletionRetentionYears.mockResolvedValue(0)
})

// ---------------------------------------------------------------------------
// GET /api/admin/completions
// ---------------------------------------------------------------------------

describe('GET /api/admin/completions', () => {
  it('returns 403 when not logged in', async () => {
    mockGetServerSession.mockResolvedValue(null)
    const res = await listCompanies()
    expect(res.status).toBe(403)
  })

  it('returns 403 for non-admin', async () => {
    mockGetServerSession.mockResolvedValue(NON_ADMIN_SESSION)
    const res = await listCompanies()
    expect(res.status).toBe(403)
  })

  it('returns 200 with empty companies list', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    const res = await listCompanies()
    expect(res.status).toBe(200)
    expect((await res.json()).companies).toHaveLength(0)
  })

  it('returns 200 with companies and completion counts', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetCompanies.mockResolvedValue([BASE_COMPANY])
    const res = await listCompanies()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.companies).toHaveLength(1)
    expect(body.companies[0].name).toBe('Acme Farm')
    expect(body.companies[0].completionCount).toBe(3)
  })
})

// ---------------------------------------------------------------------------
// GET /api/admin/companies/[id]/completions
// ---------------------------------------------------------------------------

describe('GET /api/admin/companies/[id]/completions', () => {
  it('returns 403 when not admin', async () => {
    mockGetServerSession.mockResolvedValue(null)
    const req = new NextRequest(
      'http://localhost/api/admin/companies/company_123/completions'
    )
    const res = await listCompanyCompletions(req, companyParams('company_123'))
    expect(res.status).toBe(403)
  })

  it('returns 200 with completion groups', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetGroups.mockResolvedValue([BASE_GROUP])
    const req = new NextRequest(
      'http://localhost/api/admin/companies/company_123/completions'
    )
    const res = await listCompanyCompletions(req, companyParams('company_123'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.groups).toHaveLength(1)
    expect(body.groups[0].template.title).toBe('Farmyard Safety Checklist')
    expect(body.groups[0].completionCount).toBe(2)
  })

  it('returns 200 with empty groups when no completions', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    const req = new NextRequest(
      'http://localhost/api/admin/companies/company_123/completions'
    )
    const res = await listCompanyCompletions(req, companyParams('company_123'))
    expect(res.status).toBe(200)
    expect((await res.json()).groups).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// GET /api/admin/companies/[id]/completions/[templateId]
// ---------------------------------------------------------------------------

describe('GET /api/admin/companies/[id]/completions/[templateId]', () => {
  it('returns 403 when not admin', async () => {
    mockGetServerSession.mockResolvedValue(null)
    const req = new NextRequest(
      'http://localhost/api/admin/companies/company_123/completions/template_123'
    )
    const res = await listTemplateCompletions(
      req,
      templateParams('company_123', 'template_123')
    )
    expect(res.status).toBe(403)
  })

  it('returns 404 when no assignments exist for the template', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetTemplateCompletionSummary.mockResolvedValue(null)
    const req = new NextRequest(
      'http://localhost/api/admin/companies/company_123/completions/missing'
    )
    const res = await listTemplateCompletions(
      req,
      templateParams('company_123', 'missing')
    )
    expect(res.status).toBe(404)
  })

  it('returns 200 with completions and outstanding users', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetTemplateCompletionSummary.mockResolvedValue(BASE_STATUS_SUMMARY)
    const req = new NextRequest(
      'http://localhost/api/admin/companies/company_123/completions/template_123'
    )
    const res = await listTemplateCompletions(
      req,
      templateParams('company_123', 'template_123')
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.completions).toHaveLength(1)
    expect(body.completions[0].signer.displayName).toBe('Jane Smith')
    expect(body.outstandingUsers).toHaveLength(0)
    expect(body.templateTitle).toBe('Farmyard Safety Checklist')
    expect(body.dueDate).toBeNull()
    expect(body.isOverdue).toBe(false)
    expect(mockGetTemplateCompletionSummary).toHaveBeenCalledWith(
      'company_123',
      'template_123'
    )
  })

  it('returns isOverdue true and outstanding users when overdue', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetTemplateCompletionSummary.mockResolvedValue({
      ...BASE_STATUS_SUMMARY,
      dueDate: '2024-01-01T00:00:00.000Z',
      isOverdue: true,
      completedRecords: [],
      outstandingUsers: [
        { id: 'user_456', displayName: 'Bob Jones', email: 'bob@example.com' }
      ]
    })
    const req = new NextRequest(
      'http://localhost/api/admin/companies/company_123/completions/template_123'
    )
    const res = await listTemplateCompletions(
      req,
      templateParams('company_123', 'template_123')
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.isOverdue).toBe(true)
    expect(body.outstandingUsers).toHaveLength(1)
    expect(body.outstandingUsers[0].displayName).toBe('Bob Jones')
  })
})

// ---------------------------------------------------------------------------
// GET /api/admin/completions/[id]/download
// ---------------------------------------------------------------------------

describe('GET /api/admin/completions/[id]/download', () => {
  it('returns 403 when not admin', async () => {
    mockGetServerSession.mockResolvedValue(null)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123/download'
    )
    const res = await downloadCompletion(req, idParams('record_123'))
    expect(res.status).toBe(403)
  })

  it('returns 404 when completion not found', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/missing/download'
    )
    const res = await downloadCompletion(req, idParams('missing'))
    expect(res.status).toBe(404)
  })

  it('returns 404 when completion has no PDF', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue({ ...BASE_COMPLETION, blobPath: null })
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123/download'
    )
    const res = await downloadCompletion(req, idParams('record_123'))
    expect(res.status).toBe(404)
    expect((await res.json()).error).toMatch(/pdf not available/i)
  })

  it('returns 200 with download URL', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue(BASE_COMPLETION)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123/download'
    )
    const res = await downloadCompletion(req, idParams('record_123'))
    expect(res.status).toBe(200)
    expect((await res.json()).url).toBe('https://blob.example.com/sas-url')
  })
})

// ---------------------------------------------------------------------------
// GET /api/admin/completions/[id]/files/[fieldId]
// ---------------------------------------------------------------------------

describe('GET /api/admin/completions/[id]/files/[fieldId]', () => {
  const COMPLETION_WITH_FILE = {
    ...BASE_COMPLETION,
    formData: {
      field_photo: {
        blobPath:
          'form-uploads/assignment_123/user_123/field_photo-1-photo.jpg',
        fileName: 'photo.jpg'
      }
    }
  }

  it('returns 403 when not admin', async () => {
    mockGetServerSession.mockResolvedValue(null)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123/files/field_photo'
    )
    const res = await downloadCompletionFile(
      req,
      fileFieldParams('record_123', 'field_photo')
    )
    expect(res.status).toBe(403)
  })

  it('returns 404 when completion not found', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/missing/files/field_photo'
    )
    const res = await downloadCompletionFile(
      req,
      fileFieldParams('missing', 'field_photo')
    )
    expect(res.status).toBe(404)
  })

  it('returns 404 when the field has no uploaded file', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue({ ...BASE_COMPLETION, formData: {} })
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123/files/field_photo'
    )
    const res = await downloadCompletionFile(
      req,
      fileFieldParams('record_123', 'field_photo')
    )
    expect(res.status).toBe(404)
    expect((await res.json()).error).toMatch(/file not found/i)
  })

  it('returns 200 with a download URL for the uploaded file', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue(COMPLETION_WITH_FILE)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123/files/field_photo'
    )
    const res = await downloadCompletionFile(
      req,
      fileFieldParams('record_123', 'field_photo')
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.url).toBe('https://blob.example.com/sas-url')
    expect(body.fileName).toBe('photo.jpg')
    expect(mockGenerateSasToken.mock.calls[0][1]).toBe(
      'form-uploads/assignment_123/user_123/field_photo-1-photo.jpg'
    )
    expect(mockGenerateSasToken.mock.calls[0][2]).toMatchObject({
      permissions: 'r'
    })
  })
})

// ---------------------------------------------------------------------------
// DELETE /api/admin/completions/[id]
// ---------------------------------------------------------------------------

describe('DELETE /api/admin/completions/[id]', () => {
  it('returns 403 when not admin', async () => {
    mockGetServerSession.mockResolvedValue(null)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123',
      { method: 'DELETE' }
    )
    const res = await deleteCompletion(req, idParams('record_123'))
    expect(res.status).toBe(403)
  })

  it('returns 404 when completion not found', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/missing',
      { method: 'DELETE' }
    )
    const res = await deleteCompletion(req, idParams('missing'))
    expect(res.status).toBe(404)
  })

  it('returns 200 and deletes blob when completion has a PDF', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue(BASE_COMPLETION)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123',
      { method: 'DELETE' }
    )
    const res = await deleteCompletion(req, idParams('record_123'))
    expect(res.status).toBe(200)
    expect((await res.json()).success).toBe(true)
    expect(mockDelete).toHaveBeenCalledWith('record_123')
    expect(mockDeleteBlob).toHaveBeenCalledTimes(1)
    expect(mockDeleteBlob.mock.calls[0][1]).toBe('completions/record_123.pdf')
  })

  it('returns 200 and skips blob deletion when completion has no PDF', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue({ ...BASE_COMPLETION, blobPath: null })
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123',
      { method: 'DELETE' }
    )
    const res = await deleteCompletion(req, idParams('record_123'))
    expect(res.status).toBe(200)
    expect(mockDeleteBlob).not.toHaveBeenCalled()
  })

  it('returns 403 and does not delete when still within the retention period', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue(BASE_COMPLETION) // signedAt: 2024-01-01
    mockGetCompletionRetentionYears.mockResolvedValue(5)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123',
      { method: 'DELETE' }
    )
    const res = await deleteCompletion(req, idParams('record_123'))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/data retention policy/i)
    expect(mockDelete).not.toHaveBeenCalled()
    expect(mockDeleteBlob).not.toHaveBeenCalled()
  })

  it('reads retention for the tenant resolved from the admin, not the user id', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue(BASE_COMPLETION)
    mockGetAdminTenantId.mockResolvedValue('tenant_1')
    mockGetCompletionRetentionYears.mockResolvedValue(7)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123',
      { method: 'DELETE' }
    )
    await deleteCompletion(req, idParams('record_123'))
    expect(mockGetAdminTenantId).toHaveBeenCalledWith('admin_1')
    expect(mockGetCompletionRetentionYears).toHaveBeenCalledWith('tenant_1')
    expect(mockGetCompletionRetentionYears).not.toHaveBeenCalledWith('admin_1')
  })

  it('returns 404 when the tenant cannot be resolved', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue(BASE_COMPLETION)
    mockGetAdminTenantId.mockResolvedValue(null)
    const req = new NextRequest(
      'http://localhost/api/admin/completions/record_123',
      { method: 'DELETE' }
    )
    const res = await deleteCompletion(req, idParams('record_123'))
    expect(res.status).toBe(404)
    expect((await res.json()).error).toBe('No tenant found')
    expect(mockGetAdminTenantId).toHaveBeenCalledWith('admin_1')
    expect(mockDelete).not.toHaveBeenCalled()
  })
})

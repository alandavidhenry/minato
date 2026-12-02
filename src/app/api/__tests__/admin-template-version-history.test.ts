import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as getVersionHistory } from '../admin/templates/[id]/version-history/route'

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock('@/lib/auth', () => ({ authOptions: {} }))

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('next-auth', () => ({ getServerSession: mockGetServerSession }))

const { mockGetById } = vi.hoisted(() => ({
  mockGetById: vi.fn()
}))
vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: mockGetById
}))

const { mockGetTemplateVersionHistory } = vi.hoisted(() => ({
  mockGetTemplateVersionHistory: vi.fn()
}))
vi.mock('@/lib/template-version-history', () => ({
  getTemplateVersionHistory: mockGetTemplateVersionHistory
}))

const { mockGetTemplateReviews } = vi.hoisted(() => ({
  mockGetTemplateReviews: vi.fn()
}))
vi.mock('@/lib/template-reviews', () => ({
  getTemplateReviews: mockGetTemplateReviews
}))

const { mockGetUserById } = vi.hoisted(() => ({
  mockGetUserById: vi.fn()
}))
vi.mock('@/lib/user-database', () => ({
  getUserById: mockGetUserById
}))

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const ADMIN_SESSION = { user: { id: 'admin_1', roles: ['Tenant Admin'] } }
const NON_ADMIN_SESSION = { user: { id: 'user_1', roles: ['Customer User'] } }

const BASE_TEMPLATE = {
  id: 'template_123',
  title: 'Farmyard Safety Checklist v2',
  description: 'Annual review',
  blobPath: null,
  formSchema: null,
  questions: null,
  version: 2,
  changeReason: 'Reclassified as COSHH',
  tenantId: null,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-02-01T00:00:00.000Z'
}

const HISTORY_ENTRY = {
  id: 'history_1',
  templateId: 'template_123',
  version: 1,
  changeReason: 'New COSHH regulation April 2026',
  snapshot: {
    title: 'Farmyard Safety Checklist',
    description: 'Annual review',
    formSchema: null,
    questions: null
  },
  publishedAt: '2024-01-15T00:00:00.000Z',
  publishedBy: 'admin_1',
  savedEdit: false
}

function params(id: string) {
  return { params: Promise.resolve({ id }) }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetById.mockResolvedValue(BASE_TEMPLATE)
  mockGetTemplateVersionHistory.mockResolvedValue([])
  mockGetTemplateReviews.mockResolvedValue([])
  mockGetUserById.mockResolvedValue(null)
})

describe('GET /api/admin/templates/[id]/version-history', () => {
  it('returns 403 when not admin', async () => {
    mockGetServerSession.mockResolvedValue(NON_ADMIN_SESSION)
    const req = new NextRequest(
      'http://localhost/api/admin/templates/template_123/version-history'
    )
    const res = await getVersionHistory(req, params('template_123'))
    expect(res.status).toBe(403)
  })

  it('returns 404 when template does not exist', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue(null)
    const req = new NextRequest(
      'http://localhost/api/admin/templates/missing/version-history'
    )
    const res = await getVersionHistory(req, params('missing'))
    expect(res.status).toBe(404)
  })

  it('returns just the current version when there is no history', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetTemplateVersionHistory.mockResolvedValue([])

    const req = new NextRequest(
      'http://localhost/api/admin/templates/template_123/version-history'
    )
    const res = await getVersionHistory(req, params('template_123'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.entries).toHaveLength(1)
    expect(body.entries[0]).toMatchObject({
      version: 2,
      isCurrent: true,
      changeReason: 'Reclassified as COSHH',
      publishedBy: null,
      publishedByName: null,
      publishedAt: BASE_TEMPLATE.updatedAt
    })
  })

  it('combines current + history, resolving author names, sorted desc by version', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetTemplateVersionHistory.mockResolvedValue([HISTORY_ENTRY])
    mockGetUserById.mockResolvedValue({
      id: 'admin_1',
      displayName: 'Simon Admin'
    })

    const req = new NextRequest(
      'http://localhost/api/admin/templates/template_123/version-history'
    )
    const res = await getVersionHistory(req, params('template_123'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.entries).toHaveLength(2)
    expect(body.entries[0]).toMatchObject({ version: 2, isCurrent: true })
    expect(body.entries[1]).toMatchObject({
      version: 1,
      isCurrent: false,
      changeReason: 'New COSHH regulation April 2026',
      publishedBy: 'admin_1',
      publishedByName: 'Simon Admin'
    })
  })

  it('orders saved edits within a version newest first and flags them', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetById.mockResolvedValue({
      ...BASE_TEMPLATE,
      updatedAt: new Date('2026-02-01T00:00:00.000Z')
    })
    mockGetTemplateVersionHistory.mockResolvedValue([
      {
        ...HISTORY_ENTRY,
        id: 'history_save_old',
        version: 2,
        changeReason: null,
        publishedAt: '2026-01-10T00:00:00.000Z',
        savedEdit: true
      },
      {
        ...HISTORY_ENTRY,
        id: 'history_save_new',
        version: 2,
        changeReason: null,
        publishedAt: '2026-01-20T00:00:00.000Z',
        savedEdit: true
      },
      HISTORY_ENTRY
    ])

    const req = new NextRequest(
      'http://localhost/api/admin/templates/template_123/version-history'
    )
    const res = await getVersionHistory(req, params('template_123'))
    const body = await res.json()

    expect(body.entries.map((e: { id: string }) => e.id)).toEqual([
      'current-template_123',
      'history_save_new',
      'history_save_old',
      'history_1'
    ])
    expect(body.entries[1]).toMatchObject({ version: 2, savedEdit: true })
    expect(body.entries[0]).toMatchObject({ savedEdit: false })
    expect(body.entries[3]).toMatchObject({ savedEdit: false })
  })

  it('includes "Reviewed - no changes" entries with resolved reviewer names', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetTemplateReviews.mockResolvedValue([
      {
        id: 'review_1',
        templateId: 'template_123',
        version: 2,
        reviewedAt: '2026-03-01T00:00:00.000Z',
        reviewedBy: 'admin_1',
        note: 'Still current'
      }
    ])
    mockGetUserById.mockResolvedValue({
      id: 'admin_1',
      displayName: 'Simon Admin'
    })

    const req = new NextRequest(
      'http://localhost/api/admin/templates/template_123/version-history'
    )
    const res = await getVersionHistory(req, params('template_123'))
    const body = await res.json()
    expect(body.reviews).toEqual([
      expect.objectContaining({
        id: 'review_1',
        note: 'Still current',
        reviewedByName: 'Simon Admin'
      })
    ])
  })

  it('returns 500 on unexpected error', async () => {
    mockGetServerSession.mockResolvedValue(ADMIN_SESSION)
    mockGetTemplateVersionHistory.mockRejectedValue(new Error('db error'))

    const req = new NextRequest(
      'http://localhost/api/admin/templates/template_123/version-history'
    )
    const res = await getVersionHistory(req, params('template_123'))
    expect(res.status).toBe(500)
  })
})

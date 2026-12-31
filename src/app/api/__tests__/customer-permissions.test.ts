// Who may call each customer route, and what the answer depends on
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  GET as listAssigned,
  POST as assign
} from '../customer/admin/assignments/route'
import { GET as downloadTeamPdf } from '../customer/admin/completions/[assignmentId]/download/[completionId]/route'
import { GET as teamStatus } from '../customer/admin/completions/[assignmentId]/route'
import { GET as teamGroups } from '../customer/admin/completions/route'
import { POST as completeRa } from '../customer/admin/risk-assessments/[id]/complete/route'
import { POST as discardRa } from '../customer/admin/risk-assessments/[id]/discard/route'
import { POST as suggestRa } from '../customer/admin/risk-assessments/[id]/generate-questions/route'
import { GET as raPdf } from '../customer/admin/risk-assessments/[id]/pdf/route'
import {
  DELETE as removeRa,
  GET as getRa,
  PUT as saveRa
} from '../customer/admin/risk-assessments/[id]/route'
import { GET as previewLibrary } from '../customer/admin/risk-assessments/library/[id]/route'
import { GET as searchLibrary } from '../customer/admin/risk-assessments/library/route'
import {
  GET as listRas,
  POST as copyRa
} from '../customer/admin/risk-assessments/route'
import {
  GET as getPeriod,
  PATCH as setPeriod
} from '../customer/admin/settings/review-period/route'
import { POST as generateQuestions } from '../customer/admin/templates/[id]/generate-questions/route'
import { POST as publish } from '../customer/admin/templates/[id]/publish-version/route'
import { POST as review } from '../customer/admin/templates/[id]/review/route'
import {
  DELETE as removeTemplate,
  GET as getTemplate,
  PATCH as patchTemplate
} from '../customer/admin/templates/[id]/route'
import { GET as reviewDue } from '../customer/admin/templates/review-due/route'
import {
  GET as listTemplates,
  POST as createTemplate
} from '../customer/admin/templates/route'
import { POST as uploadDocument } from '../customer/admin/templates/upload-document/route'
import { GET as listUsers } from '../customer/admin/users/route'
import { POST as complete } from '../customer/assignments/[id]/complete/route'
import { GET as assignmentDocument } from '../customer/assignments/[id]/document/route'
import { GET as assignmentDownload } from '../customer/assignments/[id]/download/route'
import { GET as getAssignment } from '../customer/assignments/[id]/route'
import { POST as uploadFile } from '../customer/assignments/[id]/upload-file/route'
import { POST as uploadSubmission } from '../customer/assignments/[id]/upload-submission/route'
import { GET as listMine } from '../customer/assignments/route'
import { GET as completionDownload } from '../customer/completions/[id]/download/route'
import { GET as completionShare } from '../customer/completions/[id]/share/route'
import { GET as listCompletions } from '../customer/completions/route'

const { mockGetServerSession, mockCookie, lib } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
  mockCookie: vi.fn(),
  lib: {
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    publish: vi.fn(),
    createAssignment: vi.fn()
  }
}))

vi.mock('@/lib/company-risk-assessments', () => ({
  listCompanyRiskAssessments: vi.fn(async () => []),
  countLibraryCopies: vi.fn(async () => 0),
  getCompanyRiskAssessment: vi.fn(async () => null),
  saveCompanyRiskAssessment: vi.fn(),
  discardCompanyRiskAssessmentChanges: vi.fn(),
  completeCompanyRiskAssessment: vi.fn(async () => ({
    ok: false,
    reason: 'not-found'
  })),
  getAssignmentBlock: vi.fn(() => null)
}))
vi.mock('@/lib/risk-assessment-library', () => ({
  searchRiskAssessmentLibrary: vi.fn(async () => ({ items: [] }))
}))
vi.mock('@/lib/pdf/risk-assessment-pdf', () => ({
  generateRiskAssessmentPDF: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: mockCookie }),
  headers: async () => new Headers()
}))
vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: lib.getById,
  createDocumentTemplate: lib.create,
  updateDocumentTemplate: lib.update,
  deleteDocumentTemplate: lib.remove,
  publishNewTemplateVersion: lib.publish,
  getAllDocumentTemplates: vi.fn(async () => []),
  getDocumentTemplatesByOwnerCompany: vi.fn(async () => [])
}))
vi.mock('@/lib/assignments', () => ({
  createAssignment: lib.createAssignment,
  createAssignmentsForNewVersion: vi.fn(async () => []),
  enrollMatchingUsersForAssignment: vi.fn(),
  getAssignmentByTemplateAndCompany: vi.fn(async () => null),
  getAssignmentById: vi.fn(async () => null),
  getAssignmentsForCompany: vi.fn(async () => []),
  getAssignmentsForUser: vi.fn(async () => []),
  getAssignmentWithTemplate: vi.fn(async () => null)
}))
vi.mock('@/lib/completion-records', () => ({
  createCompletionRecord: vi.fn(),
  updateCompletionBlobPath: vi.fn(),
  getAssignmentStatusSummary: vi.fn(async () => null),
  getCompletionById: vi.fn(async () => null),
  getCompletionGroupsByCompany: vi.fn(async () => []),
  getCompletionsForUser: vi.fn(async () => [])
}))
vi.mock('@/lib/user-database', () => ({
  getCompanyReviewPeriodMonths: vi.fn(async () => null),
  getReviewPeriodMonthsForCompany: vi.fn(async () => 12),
  updateCompanyReviewPeriodMonths: vi.fn(async () => true),
  getUserById: vi.fn(async () => null),
  getUsersByCompany: vi.fn(async () => []),
  resolveEmailRecipients: vi.fn(async () => []),
  verifyPasswordById: vi.fn(async () => false)
}))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: vi.fn(async () => ({ name: 'Acme Ltd' }))
}))
vi.mock('@/lib/template-reviews', () => ({
  getTemplatesDueForReview: vi.fn(async () => []),
  markTemplateReviewed: vi.fn()
}))
vi.mock('@/lib/prisma', () => ({
  default: {
    assignment: { findUnique: vi.fn(async () => null) },
    completionRecord: { findUnique: vi.fn(async () => null) }
  }
}))
vi.mock('@/lib/email', () => ({ sendAssignmentNotification: vi.fn() }))
vi.mock('@/lib/storage', () => ({ generateSasToken: vi.fn() }))
vi.mock('@/lib/file-system', () => ({ getFileManager: vi.fn() }))
vi.mock('@/lib/document-upload', () => ({ uploadSourceDocument: vi.fn() }))
vi.mock('@/lib/pdf/completion-pdf', () => ({ generateCompletionPDF: vi.fn() }))
vi.mock('@/lib/comprehension-question-source', () => ({
  getTemplateSourceText: vi.fn()
}))
vi.mock('@/lib/comprehension-question-generation', () => ({
  generateComprehensionQuestions: vi.fn()
}))

function session(role: string, companyPermissions: string[] = []) {
  return {
    user: {
      id: 'user_1',
      name: 'Jane Smith',
      roles: [role],
      customerCompanyId: role === 'Platform Admin' ? null : 'co_1',
      companyPermissions
    }
  }
}

function signIn(role: string, permissions: string[] = []) {
  mockGetServerSession.mockResolvedValue(session(role, permissions))
}

function request(method = 'GET', body?: unknown) {
  return new NextRequest('http://localhost/api/customer', {
    method,
    body: body === undefined ? undefined : JSON.stringify(body)
  })
}

const byId = { params: Promise.resolve({ id: 't1' }) }
const byAssignment = {
  params: Promise.resolve({ assignmentId: 'a1', completionId: 'c1' })
}

type Call = () => Promise<Response>

const PERMISSION_ROUTES: [string, string, Call][] = [
  ['completions GET', 'completions:view', () => teamGroups(request())],
  [
    'completions/[assignmentId] GET',
    'completions:view',
    () => teamStatus(request(), byAssignment)
  ],
  [
    'completion download GET',
    'completions:view',
    () => downloadTeamPdf(request(), byAssignment)
  ],
  ['assignments GET', 'completions:view', () => listAssigned()],
  ['assignments POST', 'ra:approve', () => assign(request('POST', {}))],
  ['risk-assessments GET', 'ra:edit', () => listRas()],
  ['risk-assessments POST', 'ra:edit', () => copyRa(request('POST', {}))],
  ['library GET', 'ra:edit', () => searchLibrary(request())],
  ['library/[id] GET', 'ra:edit', () => previewLibrary(request(), byId)],
  ['risk-assessments/[id] GET', 'ra:edit', () => getRa(request(), byId)],
  [
    'risk-assessments/[id] PUT',
    'ra:edit',
    () => saveRa(request('PUT', {}), byId)
  ],
  [
    'risk-assessments/[id] DELETE',
    'ra:approve',
    () => removeRa(request('DELETE'), byId)
  ],
  ['discard POST', 'ra:edit', () => discardRa(request('POST', {}), byId)],
  ['complete POST', 'ra:approve', () => completeRa(request('POST', {}), byId)],
  ['pdf GET', 'ra:edit', () => raPdf(request(), byId)],
  ['suggest questions POST', 'ra:edit', () => suggestRa(request('POST'), byId)],
  ['users GET', 'ra:approve', () => listUsers(request())],
  ['users GET', 'users:manage', () => listUsers(request())]
]

const ADMIN_ONLY_ROUTES: [string, Call][] = [
  ['settings GET', () => getPeriod()],
  ['settings PATCH', () => setPeriod(request('PATCH', {}))],
  ['templates GET', () => listTemplates()],
  ['templates POST', () => createTemplate(request('POST', {}))],
  ['upload-document POST', () => uploadDocument(request('POST'))],
  ['review-due GET', () => reviewDue()],
  ['templates/[id] GET', () => getTemplate(request(), byId)],
  ['templates/[id] PATCH', () => patchTemplate(request('PATCH', {}), byId)],
  ['templates/[id] DELETE', () => removeTemplate(request('DELETE'), byId)],
  ['publish-version POST', () => publish(request('POST'), byId)],
  ['generate-questions POST', () => generateQuestions(request('POST'), byId)],
  ['templates/[id]/review POST', () => review(request('POST'), byId)]
]

const SIGNER_ROUTES: [string, Call][] = [
  ['assignments GET', () => listMine()],
  ['assignments/[id] GET', () => getAssignment(request(), byId)],
  ['document GET', () => assignmentDocument(request(), byId)],
  ['download GET', () => assignmentDownload(request(), byId)],
  ['complete POST', () => complete(request('POST', {}), byId)],
  ['upload-file POST', () => uploadFile(request('POST'), byId)],
  ['upload-submission POST', () => uploadSubmission(request('POST'), byId)],
  ['completions GET', () => listCompletions()],
  ['completion download GET', () => completionDownload(request(), byId)],
  ['completion share GET', () => completionShare(request(), byId)]
]

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mockCookie.mockReturnValue({ value: 'co_1' })
  lib.getById.mockResolvedValue(null)
  lib.create.mockResolvedValue({ id: 'new' })
  lib.update.mockResolvedValue(true)
  lib.remove.mockResolvedValue(true)
  lib.publish.mockResolvedValue({ id: 't1', version: 2 })
  lib.createAssignment.mockResolvedValue({ id: 'a1' })
})

describe.each(PERMISSION_ROUTES)('%s needs %s', (_name, permission, call) => {
  it('refuses a user without the tick', async () => {
    signIn('Customer User')
    expect((await call()).status).toBe(403)
  })

  it('lets a user with the tick through', async () => {
    signIn('Customer User', [permission])
    expect((await call()).status).not.toBe(403)
  })

  it('lets an owner admin through only with a company open', async () => {
    signIn('Platform Admin')
    expect((await call()).status).not.toBe(403)
    mockCookie.mockReturnValue(undefined)
    expect((await call()).status).toBe(403)
  })
})

describe.each(ADMIN_ONLY_ROUTES)('%s is for admins', (_name, call) => {
  it('refuses a user even with every tick', async () => {
    signIn('Customer User', [
      'ra:approve',
      'completions:view',
      'files:manage',
      'users:manage'
    ])
    expect((await call()).status).toBe(403)
  })

  it('lets a customer admin and support through', async () => {
    signIn('Customer Admin')
    expect((await call()).status).not.toBe(403)
    signIn('Platform Admin')
    expect((await call()).status).not.toBe(403)
  })
})

describe.each(SIGNER_ROUTES)('%s is for signers', (_name, call) => {
  it('refuses an owner admin, even with a company open', async () => {
    signIn('Platform Admin')
    expect((await call()).status).toBe(403)
  })

  it('lets a user with no ticks through', async () => {
    signIn('Customer User')
    expect((await call()).status).not.toBe(403)
  })
})

describe('the template routes and risk assessments', () => {
  const FORM = {
    id: 't1',
    ownerCompanyId: 'co_1',
    sourceType: 'form',
    version: 1
  }
  const RA = { ...FORM, sourceType: 'risk-assessment' }

  const templateCalls: [string, Call][] = [
    ['GET', () => getTemplate(request(), byId)],
    ['PATCH', () => patchTemplate(request('PATCH', {}), byId)],
    ['DELETE', () => removeTemplate(request('DELETE'), byId)],
    [
      'publish',
      () => publish(request('POST', { changeReason: 'Change' }), byId)
    ],
    ['generate', () => generateQuestions(request('POST'), byId)]
  ]
  const assignIt = () => assign(request('POST', { templateId: 't1' }))

  function expectUntouched() {
    expect(lib.update).not.toHaveBeenCalled()
    expect(lib.remove).not.toHaveBeenCalled()
    expect(lib.publish).not.toHaveBeenCalled()
    expect(lib.createAssignment).not.toHaveBeenCalled()
  }

  it.each(templateCalls)(
    '%s hides a risk assessment even from admins',
    async (_n, call) => {
      signIn('Customer Admin')
      lib.getById.mockResolvedValue(RA)
      const res = await call()
      expect(res.status).toBe(404)
      expect((await res.json()).error).toBe('Template not found')
      expectUntouched()
    }
  )

  it.each(templateCalls)('%s refuses every tick', async (_n, call) => {
    signIn('Customer User', ['ra:approve', 'ra:edit'])
    for (const template of [FORM, RA]) {
      lib.getById.mockResolvedValue(template)
      expect((await call()).status).toBe(403)
    }
    expectUntouched()
  })

  it('assign hides any other template from a non-admin', async () => {
    signIn('Customer User', ['ra:approve'])
    lib.getById.mockResolvedValue(FORM)
    const res = await assignIt()
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('Template not found')
    expectUntouched()
  })

  it('assign allows a non-admin a risk assessment', async () => {
    signIn('Customer User', ['ra:approve'])
    lib.getById.mockResolvedValue(RA)
    expect((await assignIt()).status).toBe(200)
  })
})

describe('template type', () => {
  const FORM = { id: 't1', ownerCompanyId: 'co_1', sourceType: 'form' }

  beforeEach(() => {
    signIn('Customer Admin')
    lib.getById.mockResolvedValue(FORM)
  })

  it.each(['risk-assessment', 'other', '', null])(
    'cannot be created as %s',
    async (sourceType) => {
      const res = await createTemplate(
        request('POST', { title: 'T', sourceType })
      )
      expect(res.status).toBe(400)
      expect((await res.json()).error).toBe('Invalid template type')
      expect(lib.create).not.toHaveBeenCalled()
    }
  )

  it.each(['form', 'upload', undefined])(
    'can be created as %s',
    async (sourceType) => {
      const res = await createTemplate(
        request('POST', { title: 'T', sourceType })
      )
      expect(res.status).toBe(200)
    }
  )

  it('cannot be changed by PATCH or publish', async () => {
    const body = { sourceType: 'risk-assessment', changeReason: 'Change' }
    for (const res of [
      await patchTemplate(request('PATCH', body), byId),
      await publish(request('POST', body), byId)
    ]) {
      expect(res.status).toBe(400)
      expect((await res.json()).error).toBe('Invalid template type')
    }
    expect(lib.update).not.toHaveBeenCalled()
    expect(lib.publish).not.toHaveBeenCalled()
  })

  it('may be restated unchanged', async () => {
    const body = { sourceType: 'form', changeReason: 'Change' }
    expect((await patchTemplate(request('PATCH', body), byId)).status).toBe(200)
    expect((await publish(request('POST', body), byId)).status).toBe(200)
  })
})

describe('review owner of a new template', () => {
  const LIBRARY_RA = {
    id: 'lib',
    title: 'RA',
    ownerCompanyId: null,
    sourceType: 'risk-assessment',
    approvalStatus: 'approved',
    riskAssessment: { hazards: [], notices: [] }
  }
  const creators: [string, Call][] = [
    ['template', () => createTemplate(request('POST', { title: 'T' }))],
    ['risk assessment', () => copyRa(request('POST', { libraryId: 'lib' }))]
  ]

  beforeEach(() => {
    lib.getById.mockResolvedValue(LIBRARY_RA)
  })

  it.each(creators)('%s: the user who creates it', async (_name, call) => {
    signIn('Customer Admin')
    expect((await call()).status).toBe(200)
    expect(lib.create).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerCompanyId: 'co_1',
        reviewOwnerId: 'user_1'
      })
    )
  })

  it.each(creators)('%s: nobody in support', async (_name, call) => {
    signIn('Platform Admin')
    expect((await call()).status).toBe(200)
    expect(lib.create).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerCompanyId: 'co_1',
        reviewOwnerId: undefined
      })
    )
  })
})

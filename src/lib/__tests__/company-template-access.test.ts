import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getAssignableTemplate,
  getCompanyTemplate
} from '../company-template-access'

const { mockGetById } = vi.hoisted(() => ({ mockGetById: vi.fn() }))
vi.mock('@/lib/document-templates', () => ({
  getDocumentTemplateById: mockGetById
}))

const ADMIN = { companyId: 'co_1', isCompanyAdmin: true }
const MEMBER = { companyId: 'co_1', isCompanyAdmin: false }

const FORM = { id: 't1', ownerCompanyId: 'co_1', sourceType: 'form' }
const RA = { ...FORM, sourceType: 'risk-assessment' }

beforeEach(() => {
  vi.clearAllMocks()
})

describe('getCompanyTemplate', () => {
  it('returns null when the template does not exist', async () => {
    mockGetById.mockResolvedValue(null)
    expect(await getCompanyTemplate('t1', ADMIN)).toBeNull()
    expect(mockGetById).toHaveBeenCalledWith('t1')
  })

  it.each(['co_2', null])(
    'returns null for a template owned by %s',
    async (ownerCompanyId) => {
      mockGetById.mockResolvedValue({ ...FORM, ownerCompanyId })
      expect(await getCompanyTemplate('t1', ADMIN)).toBeNull()
      expect(await getAssignableTemplate('t1', ADMIN)).toBeNull()
      expect(await getAssignableTemplate('t1', MEMBER)).toBeNull()
    }
  )

  it('gives the company its own templates', async () => {
    mockGetById.mockResolvedValue(FORM)
    expect(await getCompanyTemplate('t1', ADMIN)).toEqual(FORM)
  })

  it('hides risk assessments from everyone', async () => {
    mockGetById.mockResolvedValue(RA)
    expect(await getCompanyTemplate('t1', ADMIN)).toBeNull()
    expect(await getCompanyTemplate('t1', MEMBER)).toBeNull()
  })
})

describe('getAssignableTemplate', () => {
  it('lets a company admin assign any company template', async () => {
    for (const template of [FORM, RA]) {
      mockGetById.mockResolvedValue(template)
      expect(await getAssignableTemplate('t1', ADMIN)).toEqual(template)
    }
  })

  it('gives anyone else risk assessments only', async () => {
    mockGetById.mockResolvedValue(RA)
    expect(await getAssignableTemplate('t1', MEMBER)).toEqual(RA)

    mockGetById.mockResolvedValue(FORM)
    expect(await getAssignableTemplate('t1', MEMBER)).toBeNull()
  })
})

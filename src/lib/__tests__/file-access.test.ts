import { describe, expect, it } from 'vitest'

import type { FormSchema } from '@/types/form-schema'
import { UserRole } from '@/types/rbac'

import {
  canAccessPath,
  companyTemplateUploadPrefix,
  getForeignFileFields,
  isAllowedTemplateBlobPath,
  isOwnSubmission,
  isPathInside,
  normaliseBlobPath
} from '../file-access'

describe('normaliseBlobPath', () => {
  it('trims slashes and keeps the root as an empty string', () => {
    expect(normaliseBlobPath('/acme/files/')).toBe('acme/files')
    expect(normaliseBlobPath('')).toBe('')
    expect(normaliseBlobPath('/')).toBe('')
  })

  it.each([
    'acme/../other',
    '..',
    './acme',
    'acme//other',
    'acme\\other',
    'acme/%2e%2e/other',
    'acme%2Fother',
    'acme/\0'
  ])('rejects %j', (path) => {
    expect(normaliseBlobPath(path)).toBeNull()
  })

  it.each([undefined, null, 5, {}, ['acme']])('rejects non-string %j', (v) => {
    expect(normaliseBlobPath(v)).toBeNull()
  })

  it('keeps ordinary names with dots and spaces', () => {
    expect(normaliseBlobPath('acme/My file v1.2.pdf')).toBe(
      'acme/My file v1.2.pdf'
    )
  })
})

describe('isPathInside', () => {
  it('matches the folder and its contents', () => {
    expect(isPathInside('acme', 'acme')).toBe(true)
    expect(isPathInside('acme/a/b.pdf', 'acme')).toBe(true)
  })

  it('does not match a folder that only shares a prefix', () => {
    expect(isPathInside('acme-ltd/a.pdf', 'acme')).toBe(false)
  })

  it('never matches the root or an empty folder', () => {
    expect(isPathInside('', 'acme')).toBe(false)
    expect(isPathInside('acme/a.pdf', '')).toBe(false)
  })
})

describe('canAccessPath', () => {
  it.each([UserRole.CUSTOMER_ADMIN, UserRole.CUSTOMER_USER])(
    'refuses %s everywhere',
    (role) => {
      expect(canAccessPath({ roles: [role] }, 'acme/a.pdf', 'read')).toBe(false)
      expect(canAccessPath({ roles: [role] }, '', 'read')).toBe(false)
    }
  )

  it('allows an admin, including at the root', () => {
    const admin = { roles: [UserRole.PLATFORM_ADMIN] }
    expect(canAccessPath(admin, 'acme/a.pdf', 'write')).toBe(true)
    expect(canAccessPath(admin, '', 'read')).toBe(true)
  })

  it('refuses unsafe paths, unknown roles and missing users', () => {
    expect(
      canAccessPath({ roles: [UserRole.PLATFORM_ADMIN] }, 'a/../b', 'read')
    ).toBe(false)
    expect(
      canAccessPath({ roles: ['Customer' as UserRole] }, 'acme', 'read')
    ).toBe(false)
    expect(canAccessPath({ roles: [] }, 'acme', 'read')).toBe(false)
    expect(canAccessPath(null, 'acme', 'read')).toBe(false)
  })
})

describe('isAllowedTemplateBlobPath', () => {
  const own = { companyId: 'c1' }

  it('allows the company’s own uploads and an absent path', () => {
    const path = `${companyTemplateUploadPrefix('c1')}/v1/source.pdf`
    expect(isAllowedTemplateBlobPath(path, own)).toBe(true)
    expect(isAllowedTemplateBlobPath(undefined, own)).toBe(true)
    expect(isAllowedTemplateBlobPath(null, own)).toBe(true)
  })

  it('allows the path the template already has', () => {
    const current = 'template-uploads/old/source.pdf'
    expect(isAllowedTemplateBlobPath(current, { ...own, current })).toBe(true)
  })

  it('refuses another company’s files', () => {
    for (const path of [
      'other-co/Completed Forms/signed.pdf',
      `${companyTemplateUploadPrefix('c2')}/v1/source.pdf`,
      `${companyTemplateUploadPrefix('c10')}/v1/source.pdf`,
      `${companyTemplateUploadPrefix('c1')}/../company-c2/source.pdf`,
      ''
    ]) {
      expect(isAllowedTemplateBlobPath(path, own)).toBe(false)
    }
  })
})

describe('isOwnSubmission', () => {
  it('accepts only this signer’s upload for this assignment', () => {
    expect(
      isOwnSubmission('assignment-submissions/a1/u1-v1/source.pdf', 'a1', 'u1')
    ).toBe(true)
    expect(
      isOwnSubmission('assignment-submissions/a1/u2-v1/source.pdf', 'a1', 'u1')
    ).toBe(false)
    expect(isOwnSubmission('other-co/secret.pdf', 'a1', 'u1')).toBe(false)
    expect(isOwnSubmission(undefined, 'a1', 'u1')).toBe(false)
  })
})

describe('getForeignFileFields', () => {
  const schema: FormSchema = [
    { id: 'photo', label: 'Photo', type: 'file', required: false },
    { id: 'name', label: 'Name', type: 'text', required: false }
  ]

  it('accepts the signer’s own upload and an empty field', () => {
    const own = { photo: { blobPath: 'form-uploads/a1/u1/photo-1-x.png' } }
    expect(getForeignFileFields(schema, own, 'a1', 'u1')).toEqual([])
    expect(getForeignFileFields(schema, {}, 'a1', 'u1')).toEqual([])
  })

  it('names the field when the path belongs to someone else', () => {
    for (const blobPath of ['other-co/x.pdf', 'form-uploads/a1/u2/x.png', 7]) {
      expect(
        getForeignFileFields(schema, { photo: { blobPath } }, 'a1', 'u1')
      ).toEqual(['Photo'])
    }
  })
})

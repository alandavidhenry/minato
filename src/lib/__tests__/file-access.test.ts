import { describe, expect, it } from 'vitest'

import type { FormSchema } from '@/types/form-schema'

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
  const owner = { root: null, canRead: true, canWrite: true }
  const manager = { root: 'acme-1', canRead: true, canWrite: true }
  const viewer = { root: 'acme-1', canRead: true, canWrite: false }

  it('lets an owner use the whole library, but not unsafe paths', () => {
    expect(canAccessPath(owner, '', 'read')).toBe(true)
    expect(canAccessPath(owner, 'other-2/a.pdf', 'write')).toBe(true)
    expect(canAccessPath(owner, 'a/../b', 'read')).toBe(false)
  })

  it('keeps a customer inside their own folder', () => {
    for (const path of ['', 'other-2/a.pdf', 'acme-10/a.pdf', 'completions']) {
      for (const action of ['read', 'add', 'write'] as const) {
        expect(canAccessPath(manager, path, action)).toBe(false)
      }
    }
    expect(canAccessPath(manager, 'acme-1/../other-2', 'read')).toBe(false)
  })

  it('lets a manager add to and change things inside the folder', () => {
    expect(canAccessPath(manager, 'acme-1', 'read')).toBe(true)
    expect(canAccessPath(manager, 'acme-1', 'add')).toBe(true)
    expect(canAccessPath(manager, 'acme-1/plans/a.pdf', 'write')).toBe(true)
  })

  it('never lets a customer change the company folder itself', () => {
    expect(canAccessPath(manager, 'acme-1', 'write')).toBe(false)
    expect(canAccessPath(manager, '/acme-1/', 'write')).toBe(false)
  })

  it('keeps signed records read-only for customers', () => {
    const signed = 'acme-1/Completed Forms/fire.pdf'
    expect(canAccessPath(manager, signed, 'read')).toBe(true)
    expect(canAccessPath(manager, signed, 'write')).toBe(false)
    expect(canAccessPath(manager, 'acme-1/Completed Forms', 'write')).toBe(
      false
    )
    expect(canAccessPath(manager, 'acme-1/Completed Forms', 'add')).toBe(false)
    expect(canAccessPath(owner, signed, 'write')).toBe(true)
  })

  it('lets a viewer read only', () => {
    expect(canAccessPath(viewer, 'acme-1/a.pdf', 'read')).toBe(true)
    expect(canAccessPath(viewer, 'acme-1/a.pdf', 'write')).toBe(false)
    expect(canAccessPath(viewer, 'acme-1', 'add')).toBe(false)
  })

  it('refuses everything when the company has no folder', () => {
    const none = { root: '', canRead: true, canWrite: true }
    expect(canAccessPath(none, '', 'read')).toBe(false)
    expect(canAccessPath(none, 'acme-1/a.pdf', 'read')).toBe(false)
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

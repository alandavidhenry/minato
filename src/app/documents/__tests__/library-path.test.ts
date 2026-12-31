import { describe, expect, it } from 'vitest'

import { COMPLETED_FORMS_FOLDER } from '@/lib/company-folder'

import {
  companyMoveTargets,
  folderUrl,
  toRelativePath,
  viewUrl
} from '../library-path'

const ROOT = 'acme-1'
const BASE = '/customer/files'

describe('urls', () => {
  it('never include the company folder', () => {
    expect(folderUrl('acme-1', BASE, ROOT)).toBe(BASE)
    expect(folderUrl('acme-1/a b', BASE, ROOT)).toBe(`${BASE}?path=a%20b`)
    expect(viewUrl('acme-1/a/x.pdf', BASE, ROOT)).toBe(`${BASE}/view/a%2Fx.pdf`)
  })

  it('leave the full library as it was', () => {
    expect(folderUrl('')).toBe('/documents')
    expect(folderUrl('acme-1/a')).toBe('/documents?path=acme-1%2Fa')
    expect(viewUrl('acme-1/x.pdf')).toBe('/documents/view/acme-1%2Fx.pdf')
  })

  it('do not strip a folder that only shares the start of the name', () => {
    expect(toRelativePath('acme-10/x.pdf', ROOT)).toBe('acme-10/x.pdf')
  })
})

describe('companyMoveTargets', () => {
  const node = (fullPath: string, children: [] | object[] = []) => ({
    name: fullPath.split('/').pop()!,
    fullPath,
    children: children as never[]
  })
  const tree = [
    node('acme-1', [
      node('acme-1/a', [node('acme-1/a/b')]),
      node(`acme-1/${COMPLETED_FORMS_FOLDER}`)
    ]),
    node('other-2', [node('other-2/c')])
  ]

  it('lists only the company folder, without signed records', () => {
    expect(companyMoveTargets(tree, ROOT, 'Files')).toEqual([
      { path: 'acme-1', label: 'Files' },
      { path: 'acme-1/a', label: 'a' },
      { path: 'acme-1/a/b', label: '│ b' }
    ])
  })

  it('still offers the root when the folder is empty', () => {
    expect(companyMoveTargets([], ROOT, 'Files')).toEqual([
      { path: 'acme-1', label: 'Files' }
    ])
  })
})

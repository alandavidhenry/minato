import { describe, expect, it } from 'vitest'

import { isSignedRecordsPath, resolveLibraryPath } from '../library-path'

const ROOT = 'acme-1'

describe('resolveLibraryPath', () => {
  it.each([
    [undefined, 'acme-1'],
    ['', 'acme-1'],
    ['a/b', 'acme-1/a/b'],
    ['/a/', 'acme-1/a'],
    ['other-2', 'acme-1/other-2']
  ])('places %s inside the company folder', (relative, expected) => {
    expect(resolveLibraryPath(ROOT, relative)).toBe(expected)
  })

  it.each(['..', 'a/../..', 'a%2f..', 'a\\b'])('rejects %s', (relative) => {
    expect(resolveLibraryPath(ROOT, relative)).toBeNull()
  })

  it('rejects a repeated query value', () => {
    expect(resolveLibraryPath(ROOT, ['a', 'b'])).toBeNull()
  })
})

it('recognises signed records', () => {
  expect(isSignedRecordsPath('acme-1/Completed Forms/x.pdf', ROOT)).toBe(true)
  expect(isSignedRecordsPath('acme-1/Completed Forms 2', ROOT)).toBe(false)
})

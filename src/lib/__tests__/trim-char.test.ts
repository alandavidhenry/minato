import { describe, expect, it } from 'vitest'

import { normaliseBlobPath } from '../file-access'
import { trimChar } from '../trim-char'

describe('trimChar', () => {
  it.each([
    ['//a/b//', 'a/b'],
    ['a', 'a'],
    ['///', ''],
    ['', '']
  ])('%s → %s', (value, expected) => {
    expect(trimChar(value, '/')).toBe(expected)
  })

  it('stays fast on long hostile paths', () => {
    const start = performance.now()
    normaliseBlobPath(`a${'/'.repeat(200_000)}b`)
    expect(performance.now() - start).toBeLessThan(1000)
  })
})

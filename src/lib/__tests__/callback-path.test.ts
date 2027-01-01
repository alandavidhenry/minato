import { describe, expect, it } from 'vitest'

import { safeCallbackPath } from '../callback-path'

describe('safeCallbackPath', () => {
  it('keeps pages of this site', () => {
    expect(safeCallbackPath('/customer/documents?a=1#b')).toBe(
      '/customer/documents?a=1#b'
    )
    expect(safeCallbackPath(null)).toBe('/')
  })

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    'javascript:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,x',
    'https://'
  ])('refuses %s', (value) => {
    expect(safeCallbackPath(value)).toBe('/')
  })

  it('does not turn a path into another address', () => {
    expect(safeCallbackPath('/.//evil.example')).toBe('/evil.example')
  })
})

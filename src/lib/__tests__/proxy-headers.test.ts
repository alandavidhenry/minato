import { describe, expect, it } from 'vitest'

import { getProxyHeaders } from '@/lib/proxy-headers'

describe('getProxyHeaders', () => {
  it.each(['application/pdf', 'image/png', 'Application/PDF; charset=binary'])(
    'shows %s in the page',
    (type) => {
      const headers = getProxyHeaders(type)
      expect(headers['Content-Type']).toBe(type.split(';')[0].toLowerCase())
      expect(headers['Content-Disposition']).toBe('inline')
    }
  )

  it.each(['text/html', 'image/svg+xml', 'application/xhtml+xml', '', null])(
    'never lets a browser run %j as a page',
    (type) => {
      const headers = getProxyHeaders(type)
      expect(headers['Content-Type']).toBe('application/octet-stream')
      expect(headers['Content-Disposition']).toBe('attachment')
      expect(headers['X-Content-Type-Options']).toBe('nosniff')
    }
  )
})

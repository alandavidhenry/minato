import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '../shorturl/create/route'

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))

const { mockCreateShortUrl } = vi.hoisted(() => ({
  mockCreateShortUrl: vi.fn()
}))
vi.mock('@/lib/url-shortener', () => ({ createShortUrl: mockCreateShortUrl }))

const APP_URL = 'http://localhost/shared/view?url=abc&name=x.pdf'

const create = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/shorturl/create', {
      method: 'POST',
      body: JSON.stringify(body)
    })
  )

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('BETTER_AUTH_URL', 'https://portal.example.com')
  vi.stubEnv('AZURE_STORAGE_PROXY_HOST', 'Store.blob.core.windows.net')
  mockGetServerSession.mockResolvedValue({
    user: { id: 'user-1', roles: ['Customer User'] }
  })
  mockCreateShortUrl.mockResolvedValue('abc1234')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/shorturl/create', () => {
  it('returns 401 when not logged in', async () => {
    mockGetServerSession.mockResolvedValue(null)
    expect((await create({ url: APP_URL })).status).toBe(401)
    expect(mockCreateShortUrl).not.toHaveBeenCalled()
  })

  it('returns 400 when the url is missing', async () => {
    const res = await create({})
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('URL is required')
  })

  it.each([
    APP_URL,
    'https://portal.example.com/shared/view?url=abc',
    'https://store.blob.core.windows.net/documents/x.xlsx?sig=a%2Fb'
  ])('shortens %s for a customer', async (url) => {
    const res = await create({ url })
    expect(res.status).toBe(200)
    expect((await res.json()).shortUrl).toContain('/s/abc1234')
    expect(mockCreateShortUrl).toHaveBeenCalledWith(url, 7)
  })

  it.each([
    'https://evil.example.com/x',
    'http://store.blob.core.windows.net/x',
    'https://store.blob.core.windows.net.evil.com/x',
    'https://portal.example.com@evil.com/x',
    'blob:https://portal.example.com/x',
    'javascript:alert(1)',
    '/relative',
    42
  ])('returns 400 for %s', async (url) => {
    const res = await create({ url })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: 'This link cannot be shortened.'
    })
    expect(mockCreateShortUrl).not.toHaveBeenCalled()
  })

  it.each([
    [1, 1],
    [90, 90],
    [365, 90],
    [-5, 7],
    [0, 7],
    [2.9, 2],
    ['30', 30],
    [null, 7],
    [undefined, 7]
  ])('turns expirationDays %s into %s', async (expirationDays, expected) => {
    await create({ url: APP_URL, expirationDays })
    expect(mockCreateShortUrl).toHaveBeenCalledWith(APP_URL, expected)
  })
})

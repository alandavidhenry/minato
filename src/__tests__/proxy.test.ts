import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

import { proxy } from '../proxy'

// vi.mock is hoisted by Vitest — runs before imports regardless of placement
const { mockGetSession } = vi.hoisted(() => ({ mockGetSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: mockGetSession } }
}))

// Better Auth session with the role column (see src/lib/auth.ts additionalFields)
function sessionWithRole(role: string) {
  return { user: { id: 'u1', role } } as never
}

function makeRequest(pathname: string): NextRequest {
  return new NextRequest(`http://localhost${pathname}`)
}

describe('proxy', () => {
  it('redirects unauthenticated requests to sign-in', async () => {
    mockGetSession.mockResolvedValueOnce(null)
    const res = await proxy(makeRequest('/documents'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toContain('/auth/signin')
  })

  it('allows platform admins to access /documents', async () => {
    mockGetSession.mockResolvedValueOnce(sessionWithRole('Platform Admin'))
    const res = await proxy(makeRequest('/documents'))
    expect(res.status).toBe(200)
  })

  it('allows platform admins to access /scan', async () => {
    mockGetSession.mockResolvedValueOnce(sessionWithRole('Platform Admin'))
    const res = await proxy(makeRequest('/scan'))
    expect(res.status).toBe(200)
  })

  it('redirects Customer User away from /documents to /customer', async () => {
    mockGetSession.mockResolvedValueOnce(sessionWithRole('Customer User'))
    const res = await proxy(makeRequest('/documents'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toContain('/customer')
  })

  it('redirects Customer Admin away from /documents to /customer', async () => {
    mockGetSession.mockResolvedValueOnce(sessionWithRole('Customer Admin'))
    const res = await proxy(makeRequest('/documents/some/path'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toContain('/customer')
  })

  it('redirects Customer User away from /scan to /customer', async () => {
    mockGetSession.mockResolvedValueOnce(sessionWithRole('Customer User'))
    const res = await proxy(makeRequest('/scan'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toContain('/customer')
  })

  it('allows customer roles to access /customer routes', async () => {
    mockGetSession.mockResolvedValueOnce(sessionWithRole('Customer User'))
    const res = await proxy(makeRequest('/customer/documents/123'))
    expect(res.status).toBe(200)
  })
})

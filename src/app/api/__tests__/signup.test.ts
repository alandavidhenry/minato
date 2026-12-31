import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as forgotPassword } from '../auth/forgot-password/route'
import { POST } from '../signup/route'

const { mockSignUp, mockLimits, mockGetUser } = vi.hoisted(() => ({
  mockSignUp: vi.fn(),
  mockLimits: vi.fn(),
  mockGetUser: vi.fn()
}))
vi.mock('@/lib/prisma', () => ({ default: {} }))
vi.mock('@/lib/email', () => ({}))
vi.mock('@/lib/rate-limit', () => ({ checkEmailRequestLimits: mockLimits }))
vi.mock('@/lib/user-database', () => ({ getUserByEmail: mockGetUser }))
vi.mock('@/lib/sign-up', async (original) => ({
  ...(await original<object>()),
  signUp: mockSignUp
}))

const FORM = {
  displayName: 'Sam',
  companyName: 'Acme',
  email: 'sam@co.com',
  acceptTerms: true
}
const request = (body: unknown) =>
  new Request('http://localhost/x', {
    method: 'POST',
    body: JSON.stringify(body)
  })

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('SIGNUP_ENABLED', 'true')
  mockLimits.mockResolvedValue(true)
})
afterEach(() => vi.unstubAllEnvs())

describe('POST /api/signup', () => {
  it.each(['', 'false', '1'])('is off when SIGNUP_ENABLED is %j', async (v) => {
    vi.stubEnv('SIGNUP_ENABLED', v)
    expect((await POST(request(FORM))).status).toBe(404)
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it('says nothing about whether the address has an account', async () => {
    const res = await POST(request(FORM))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true })
  })

  it('checks the form before counting it', async () => {
    expect((await POST(request({ ...FORM, email: 'x' }))).status).toBe(400)
    expect(mockLimits).not.toHaveBeenCalled()
  })

  it('stops once a limit is reached', async () => {
    mockLimits.mockResolvedValue(false)
    expect((await POST(request(FORM))).status).toBe(429)
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it('hides why it failed', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockSignUp.mockRejectedValue(new Error('smtp detail'))
    const res = await POST(request(FORM))
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('smtp')
    log.mockRestore()
  })
})

describe('POST /api/auth/forgot-password', () => {
  it('is limited too, before looking anyone up', async () => {
    mockLimits.mockResolvedValue(false)
    expect((await forgotPassword(request({ email: 'a@b.co' }))).status).toBe(
      429
    )
    expect(mockGetUser).not.toHaveBeenCalled()
  })
})

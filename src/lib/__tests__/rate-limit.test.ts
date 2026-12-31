import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  checkEmailRequestLimits,
  consumeRateLimit,
  getClientIp
} from '@/lib/rate-limit'

const { mockQueryRaw } = vi.hoisted(() => ({ mockQueryRaw: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ default: { $queryRaw: mockQueryRaw } }))

const from = (forwarded?: string) =>
  new Request('http://localhost/x', {
    headers: forwarded ? { 'x-forwarded-for': forwarded } : {}
  })

beforeEach(() => {
  mockQueryRaw.mockReset()
  mockQueryRaw.mockResolvedValue([{ count: 1 }])
})

describe('getClientIp', () => {
  it.each([
    ['203.0.113.9:51234', '203.0.113.9'],
    ['203.0.113.9', '203.0.113.9'],
    ['[2001:db8::1]:443', '2001:db8::1'],
    ['2001:db8::1', '2001:db8::1']
  ])('reads %s', (header, ip) => {
    expect(getClientIp(from(header))).toBe(ip)
  })

  it('ignores addresses the caller made up', () => {
    expect(getClientIp(from('1.1.1.1, 2.2.2.2, 203.0.113.9:80'))).toBe(
      '203.0.113.9'
    )
  })

  it('counts callers without an address together', () => {
    expect(getClientIp(from())).toBe('unknown')
  })
})

describe('consumeRateLimit', () => {
  const rule = { limit: 3, windowMs: 1000 }

  it('allows up to the limit', async () => {
    mockQueryRaw.mockResolvedValue([{ count: 3 }])
    expect(await consumeRateLimit('k', rule)).toBe(true)
    mockQueryRaw.mockResolvedValue([{ count: 4 }])
    expect(await consumeRateLimit('k', rule)).toBe(false)
  })
})

describe('checkEmailRequestLimits', () => {
  it('stores no address or IP in the clear', async () => {
    await checkEmailRequestLimits(from('203.0.113.9'), 'signup', 'Sam@Co.com')
    const sent = JSON.stringify(mockQueryRaw.mock.calls)
    expect(mockQueryRaw).toHaveBeenCalledTimes(3)
    expect(sent).not.toMatch(/203\.0|sam@co/i)
  })

  it('stops at the first limit reached, sparing the shared one', async () => {
    mockQueryRaw.mockResolvedValue([{ count: 99 }])
    expect(await checkEmailRequestLimits(from('1.2.3.4'), 'reset', 'a')).toBe(
      false
    )
    expect(mockQueryRaw).toHaveBeenCalledTimes(1)
  })
})

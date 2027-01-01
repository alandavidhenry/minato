import { describe, expect, it } from 'vitest'

import { parseShareDays } from '../share-expiry'

describe('parseShareDays', () => {
  it.each([1, 7, 30, 90, '30'])('keeps the offered choice %j', (value) => {
    expect(parseShareDays(value)).toBe(Number(value))
  })

  it.each([null, undefined, '', 'abc', 0, -5, Number.NaN, Infinity])(
    'falls back to 7 days for %j',
    (value) => {
      expect(parseShareDays(value)).toBe(7)
    }
  )

  it('caps long links and drops fractions', () => {
    expect(parseShareDays('36500')).toBe(90)
    expect(parseShareDays(2.9)).toBe(2)
    expect(parseShareDays(0.5)).toBe(1)
  })
})

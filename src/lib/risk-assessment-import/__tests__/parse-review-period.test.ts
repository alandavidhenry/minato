import { describe, expect, it } from 'vitest'

import { parseReviewPeriod } from '../parse-review-period'

describe('parseReviewPeriod', () => {
  it.each([
    ['2 Years', 24],
    ['1 year', 12],
    ['12 Months', 12],
    ['6 months', 6],
    ['10 yrs', 120]
  ])('reads %s as %i months', (text, months) => {
    expect(parseReviewPeriod(text)).toBe(months)
  })

  it.each(['', 'Sometimes', '2', '0 Months', '11 Years', '200 Months'])(
    'returns null for %j',
    (text) => {
      expect(parseReviewPeriod(text)).toBeNull()
    }
  )
})

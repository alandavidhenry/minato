import { describe, expect, it } from 'vitest'

import type { RiskRating } from '@/types/risk-assessment'

import { pickRatingValue } from '../risk-assessment-edit'

describe('pickRatingValue', () => {
  it('holds the first half of a rating until the second is picked', () => {
    const first = pickRatingValue({}, 'likelihood', 4)

    expect(first.complete).toBeNull()
    expect(first.picked).toEqual({ likelihood: 4 })
  })

  it('completes the rating once both values are picked, in either order', () => {
    const a = pickRatingValue(
      pickRatingValue({}, 'likelihood', 4).picked,
      'severity',
      3
    )
    const b = pickRatingValue(
      pickRatingValue({}, 'severity', 3).picked,
      'likelihood',
      4
    )

    expect(a.complete).toEqual({ likelihood: 4, severity: 3 })
    expect(b.complete).toEqual({ likelihood: 4, severity: 3 })
    expect(a.picked).toEqual({})
  })

  it('changes one value of an already complete rating', () => {
    const complete: RiskRating = { likelihood: 2, severity: 2 }
    const next = pickRatingValue(complete, 'severity', 5)

    expect(next.complete).toEqual({ likelihood: 2, severity: 5 })
  })
})

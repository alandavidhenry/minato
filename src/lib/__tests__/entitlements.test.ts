import { describe, expect, it } from 'vitest'

import { getEntitlements } from '@/lib/entitlements'

describe('getEntitlements', () => {
  it('limits a trial and opens up the full plan', () => {
    expect(getEntitlements('trial')).toMatchObject({
      aiDraftsPerMonth: 5,
      libraryCopies: 10
    })
    expect(getEntitlements('full')).toMatchObject({
      aiDraftsPerMonth: 50,
      libraryCopies: null
    })
  })

  it.each([null, undefined, 'enterprise'])('treats %s as a trial', (plan) => {
    expect(getEntitlements(plan)).toEqual(getEntitlements('trial'))
  })
})

import { describe, expect, it } from 'vitest'

import { getReviewPath } from '../review-path'

describe('getReviewPath', () => {
  it.each([
    [null, 'risk-assessment', '/admin/templates'],
    ['c1', 'risk-assessment', '/customer/admin/risk-assessments/t1'],
    ['c1', 'form', '/customer/admin/templates']
  ])('owner %s, %s → %s', (ownerCompanyId, sourceType, path) => {
    expect(getReviewPath({ id: 't1', sourceType, ownerCompanyId })).toBe(path)
  })
})

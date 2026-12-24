import { describe, expect, it } from 'vitest'

import type { ImportCandidate } from '@/types/risk-assessment-import'

import { libraryReviewDue, libraryTemplateRow } from '../risk-assessment-load'

const IMPORTED = new Date('2026-12-24T09:00:00.000Z')

function candidate(overrides: Partial<ImportCandidate> = {}): ImportCandidate {
  return {
    importKey: 'RA769-859f4a9a',
    fileName: 'RA769.01 - Load Security (CXP).docx',
    title: 'Load Security',
    content: {
      reference: 'RA769',
      processOrActivity: 'Load Security',
      notices: [],
      notes: '',
      hazards: []
    },
    changes: [],
    flags: [],
    warnings: [],
    needsReview: false,
    ...overrides
  }
}

describe('libraryReviewDue', () => {
  it('is 12 months after import for the first RA', () => {
    expect(libraryReviewDue(IMPORTED, 0, 845).toISOString()).toBe(
      '2027-12-24T09:00:00.000Z'
    )
  })

  it('spreads the rest across the following months, never before 12 months', () => {
    const months = Array.from({ length: 845 }, (_, i) =>
      libraryReviewDue(IMPORTED, i, 845).getUTCMonth()
    )
    const perMonth = new Map<number, number>()
    for (const m of months) perMonth.set(m, (perMonth.get(m) ?? 0) + 1)

    expect(perMonth.size).toBe(12)
    expect(Math.max(...perMonth.values())).toBeLessThanOrEqual(71)
    expect(libraryReviewDue(IMPORTED, 844, 845).getFullYear()).toBe(2028)
  })

  it('handles an empty batch', () => {
    expect(libraryReviewDue(IMPORTED, 0, 0).toISOString()).toBe(
      '2027-12-24T09:00:00.000Z'
    )
  })
})

describe('libraryTemplateRow', () => {
  it('maps an RA to a library template keyed by its import key', () => {
    const row = libraryTemplateRow(candidate(), {
      tenantId: 'tenant-1',
      importedAt: IMPORTED,
      index: 0,
      total: 1
    })

    expect(row).toMatchObject({
      id: 'RA769-859f4a9a',
      title: 'Load Security',
      tenantId: 'tenant-1',
      category: 'Risk Assessment',
      sourceType: 'risk-assessment',
      formSchema: null,
      questions: null,
      version: 1,
      reviewPeriodMonths: 12,
      approvalStatus: 'approved',
      approvedAt: IMPORTED
    })
    expect(row.riskAssessment).toEqual(candidate().content)
  })
})

import { describe, expect, it } from 'vitest'

import type { RiskAssessmentContent } from '@/types/risk-assessment'

import {
  formatReviewPeriod,
  headerFields,
  ratingDisplay,
  reviewDueDate
} from '../risk-assessment-view'

const LIBRARY: RiskAssessmentContent = {
  reference: 'RA762',
  processOrActivity: 'Young Persons / Work Experience Placement',
  notices: [],
  hazards: []
}

const COMPLETED = {
  assessment: {
    assessedById: 'u1',
    assessedByName: 'Sam Lee',
    assessedAt: '2026-12-27T09:30:00.000Z'
  }
}

describe('formatReviewPeriod', () => {
  it.each([
    [24, '2 years'],
    [12, '1 year'],
    [18, '18 months'],
    [6, '6 months']
  ])('formats %i months as %s', (months, text) => {
    expect(formatReviewPeriod(months)).toBe(text)
  })

  it.each([null, undefined, 0])('is empty for %p', (months) => {
    expect(formatReviewPeriod(months)).toBe('')
  })
})

describe('reviewDueDate', () => {
  it('is null until the RA is completed', () => {
    expect(reviewDueDate({ ...LIBRARY, reviewPeriodMonths: 12 })).toBeNull()
  })

  it('is the completion date plus the review period', () => {
    const due = reviewDueDate({
      ...LIBRARY,
      ...COMPLETED,
      reviewPeriodMonths: 12
    })
    expect(due?.toISOString().slice(0, 10)).toBe('2027-12-27')
  })

  it('is the custom date when one was picked, over the period', () => {
    const due = reviewDueDate({
      ...LIBRARY,
      ...COMPLETED,
      reviewPeriodMonths: 12,
      customReviewDate: '2028-03-01'
    })
    expect(due?.toISOString().slice(0, 10)).toBe('2028-03-01')
  })
})

describe('headerFields', () => {
  it('lists the nine header fields in the agreed order', () => {
    expect(headerFields(LIBRARY).map((f) => f.label)).toEqual([
      'Company name',
      'Division',
      'Location',
      'Activity / task',
      'Reference Number',
      'Next review date',
      'Maximum Review Period',
      'Assessed By',
      'Reviewed By'
    ])
  })

  it('leaves company, location, date and assessors blank on a library RA', () => {
    const values = headerFields({ ...LIBRARY, reviewPeriodMonths: 24 })
    expect(values.map((f) => f.value)).toEqual([
      '',
      '',
      '',
      'Young Persons / Work Experience Placement',
      'RA762',
      '',
      '2 years',
      '',
      ''
    ])
  })

  it('fills the company fields and the auto date on a completed company RA', () => {
    const values = headerFields({
      ...LIBRARY,
      ...COMPLETED,
      companyName: 'Tasty Foods Ltd',
      division: 'Labs',
      location: 'Warehouse',
      reviewPeriodMonths: 12,
      reviewedByName: 'Pat Doe'
    })

    expect(values[0].value).toBe('Tasty Foods Ltd')
    expect(values[1].value).toBe('Labs')
    expect(values[2].value).toBe('Warehouse')
    expect(values[5].value).toBe('27/12/2027')
    expect(values[7].value).toBe('Sam Lee')
    expect(values[8].value).toBe('Pat Doe')
  })

  it('shows the custom review date in the period field', () => {
    const values = headerFields({
      ...LIBRARY,
      ...COMPLETED,
      customReviewDate: '2028-03-01'
    })
    expect(values[6].value).toBe('01/03/2028')
  })
})

describe('ratingDisplay', () => {
  it('is unrated without a rating', () => {
    expect(ratingDisplay(null)).toEqual({ kind: 'unrated' })
    expect(ratingDisplay(undefined)).toEqual({ kind: 'unrated' })
  })

  it('gives the score and band of a rating', () => {
    const display = ratingDisplay({ likelihood: 4, severity: 4 })
    expect(display).toMatchObject({
      kind: 'rated',
      score: 16,
      band: { id: 'tolerable' }
    })
  })
})

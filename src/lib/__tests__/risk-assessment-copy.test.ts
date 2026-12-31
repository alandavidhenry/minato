import { describe, expect, it } from 'vitest'

import type { RiskAssessmentContent } from '@/types/risk-assessment'

import { companyCopyContent } from '../risk-assessment-copy'

const LIBRARY: RiskAssessmentContent = {
  reference: 'RA762',
  processOrActivity: 'Young Persons / Work Experience Placement',
  notices: ['Any queries go to Line Management'],
  notes: '',
  hazards: [
    {
      id: 'h1',
      hazard: 'Moving vehicles',
      personsAtRisk: 'Young person',
      existingControls: 'Keep a clear distance.',
      furtherActions: 'Monitor.'
    },
    {
      id: 'h2',
      hazard: 'Slips',
      personsAtRisk: 'Staff',
      existingControls: 'Mop spills.',
      furtherActions: ''
    }
  ],
  reviewPeriodMonths: 24
}

describe('companyCopyContent', () => {
  it('keeps the library text, reference and hazard ids', () => {
    const copy = companyCopyContent(LIBRARY, 'Tasty Foods Ltd')

    expect(copy.reference).toBe('RA762')
    expect(copy.processOrActivity).toBe(LIBRARY.processOrActivity)
    expect(copy.notices).toEqual(LIBRARY.notices)
    expect(copy.hazards.map((h) => h.id)).toEqual(['h1', 'h2'])
    expect(copy.hazards[0].hazard).toBe('Moving vehicles')
  })

  it('sets the company name and leaves the company-only fields for the assessor', () => {
    const copy = companyCopyContent(LIBRARY, 'Tasty Foods Ltd')

    expect(copy.companyName).toBe('Tasty Foods Ltd')
    expect(copy.location).toBeNull()
    expect(copy.division).toBeNull()
    expect(copy.customReviewDate).toBeNull()
    expect(copy.assessment).toBeNull()
    expect(copy.reviewedByName).toBeNull()
  })

  it('starts with every hazard unrated and empty notes (D23)', () => {
    const copy = companyCopyContent(LIBRARY, 'Tasty Foods Ltd')

    for (const hazard of copy.hazards) {
      expect(hazard.initialRating).toBeNull()
      expect(hazard.residualRating).toBeNull()
    }
    expect(copy.notes).toBe('')
  })

  it('carries the library review period over as the starting point', () => {
    expect(
      companyCopyContent(LIBRARY, 'Tasty Foods Ltd').reviewPeriodMonths
    ).toBe(24)
  })

  it('falls back to 12 months when the library has no review period', () => {
    const copy = companyCopyContent(
      { ...LIBRARY, reviewPeriodMonths: null },
      'Tasty Foods Ltd'
    )
    expect(copy.reviewPeriodMonths).toBe(12)
  })

  it('does not share arrays or objects with the library content', () => {
    const copy = companyCopyContent(LIBRARY, 'Tasty Foods Ltd')

    copy.notices.push('Added later')
    copy.hazards[0].hazard = 'Changed'

    expect(LIBRARY.notices).toHaveLength(1)
    expect(LIBRARY.hazards[0].hazard).toBe('Moving vehicles')
  })
})

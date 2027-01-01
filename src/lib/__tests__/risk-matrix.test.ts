import { describe, expect, it } from 'vitest'

import type {
  RiskAssessmentContent,
  RiskHazard,
  RiskMatrix
} from '@/types/risk-assessment'

import {
  DEFAULT_RISK_MATRIX,
  calculateRiskScore,
  getCompletionIssues,
  getRatingBand,
  getRiskBand,
  isRiskAssessmentContent,
  isValidRiskRating
} from '../risk-matrix'

const RATED_HAZARD: RiskHazard = {
  id: 'h1',
  hazard: 'Drawing in to baler',
  personsAtRisk: 'Operators',
  existingControls: 'Guards and interlocks fitted',
  furtherActions: 'Test interlocks weekly',
  initialRating: { likelihood: 4, severity: 4 },
  residualRating: { likelihood: 2, severity: 4 }
}

const COMPANY_DRAFT: RiskAssessmentContent = {
  reference: 'RA066',
  processOrActivity: 'Paper waste baler',
  notices: [],
  hazards: [RATED_HAZARD],
  companyName: 'Tasty Foods Ltd',
  location: 'Unit 4 loading bay',
  reviewPeriodMonths: 12
}

describe('DEFAULT_RISK_MATRIX', () => {
  it('has five likelihood and five severity levels numbered 1 to 5', () => {
    expect(DEFAULT_RISK_MATRIX.likelihood.map((l) => l.value)).toEqual([
      1, 2, 3, 4, 5
    ])
    expect(DEFAULT_RISK_MATRIX.severity.map((s) => s.value)).toEqual([
      1, 2, 3, 4, 5
    ])
  })

  it('has bands that cover every score from 1 to 25 exactly once', () => {
    for (let score = 1; score <= 25; score++) {
      const matching = DEFAULT_RISK_MATRIX.bands.filter(
        (b) => score >= b.minScore && score <= b.maxScore
      )
      expect(matching).toHaveLength(1)
    }
  })
})

describe('calculateRiskScore', () => {
  it('multiplies likelihood by severity', () => {
    expect(calculateRiskScore({ likelihood: 4, severity: 3 })).toBe(12)
    expect(calculateRiskScore({ likelihood: 1, severity: 1 })).toBe(1)
    expect(calculateRiskScore({ likelihood: 5, severity: 5 })).toBe(25)
  })
})

describe('getRiskBand', () => {
  it.each([
    [1, 'acceptable'],
    [4, 'acceptable'],
    [5, 'adequate'],
    [9, 'adequate'],
    [10, 'tolerable'],
    [16, 'tolerable'],
    [17, 'unacceptable'],
    [25, 'unacceptable']
  ])('puts score %i in the %s band', (score, bandId) => {
    expect(getRiskBand(score).id).toBe(bandId)
  })

  it('uses a custom matrix when given one', () => {
    const custom: RiskMatrix = {
      ...DEFAULT_RISK_MATRIX,
      bands: [
        { ...DEFAULT_RISK_MATRIX.bands[0], minScore: 1, maxScore: 10 },
        { ...DEFAULT_RISK_MATRIX.bands[3], minScore: 11, maxScore: 25 }
      ]
    }
    expect(getRiskBand(10, custom).id).toBe('acceptable')
    expect(getRiskBand(11, custom).id).toBe('unacceptable')
  })

  it('throws when no band covers the score', () => {
    expect(() => getRiskBand(0)).toThrow()
    expect(() => getRiskBand(26)).toThrow()
  })
})

describe('getRatingBand', () => {
  it('bands a rating by its score', () => {
    expect(getRatingBand({ likelihood: 4, severity: 4 }).id).toBe('tolerable')
    expect(getRatingBand({ likelihood: 5, severity: 4 }).id).toBe(
      'unacceptable'
    )
  })
})

describe('isValidRiskRating', () => {
  it('accepts whole numbers from 1 to 5 on both scales', () => {
    expect(isValidRiskRating({ likelihood: 1, severity: 5 })).toBe(true)
  })

  it.each([
    [null],
    [undefined],
    ['H'],
    [{ likelihood: 0, severity: 3 }],
    [{ likelihood: 6, severity: 3 }],
    [{ likelihood: 2.5, severity: 3 }],
    [{ likelihood: '3', severity: 3 }],
    [{ likelihood: 3 }]
  ])('rejects %j', (value) => {
    expect(isValidRiskRating(value)).toBe(false)
  })
})

describe('isRiskAssessmentContent', () => {
  it('accepts an unrated library RA', () => {
    const library: RiskAssessmentContent = {
      reference: 'RA066',
      processOrActivity: 'Paper waste baler',
      notices: ['Restricted to trained persons only'],
      hazards: [
        {
          id: 'h1',
          hazard: 'Fire',
          personsAtRisk: 'Anyone in the building',
          existingControls: 'Extinguishers next to machine',
          furtherActions: 'None'
        }
      ]
    }
    expect(isRiskAssessmentContent(library)).toBe(true)
  })

  it('accepts the company, division, reviewer and custom review date', () => {
    expect(
      isRiskAssessmentContent({
        ...COMPANY_DRAFT,
        division: 'Labs',
        reviewedByName: 'Pat Doe',
        reviewPeriodMonths: null,
        customReviewDate: '2028-03-01'
      })
    ).toBe(true)
  })

  it('accepts a completed company RA', () => {
    expect(
      isRiskAssessmentContent({
        ...COMPANY_DRAFT,
        assessment: {
          assessedById: 'user_1',
          assessedByName: 'Jo Smith',
          assessedAt: '2026-12-17T10:00:00.000Z'
        }
      })
    ).toBe(true)
  })

  it.each([
    ['null', null],
    ['a string', 'RA066'],
    ['missing hazards', { processOrActivity: 'x', notices: [] }],
    ['non-array notices', { ...COMPANY_DRAFT, notices: 'x' }],
    [
      'a hazard without an id',
      { ...COMPANY_DRAFT, hazards: [{ ...RATED_HAZARD, id: '' }] }
    ],
    [
      'duplicate hazard ids',
      { ...COMPANY_DRAFT, hazards: [RATED_HAZARD, RATED_HAZARD] }
    ],
    [
      'an invalid rating',
      {
        ...COMPANY_DRAFT,
        hazards: [
          { ...RATED_HAZARD, initialRating: { likelihood: 9, severity: 1 } }
        ]
      }
    ],
    ['a non-string location', { ...COMPANY_DRAFT, location: 4 }],
    ['a non-string company name', { ...COMPANY_DRAFT, companyName: 4 }],
    [
      'a custom review date that is not YYYY-MM-DD',
      { ...COMPANY_DRAFT, customReviewDate: '27/12/27' }
    ],
    [
      'a non-numeric review period',
      { ...COMPANY_DRAFT, reviewPeriodMonths: '12' }
    ],
    [
      'an incomplete assessment record',
      { ...COMPANY_DRAFT, assessment: { assessedById: 'user_1' } }
    ]
  ])('rejects %s', (_label, value) => {
    expect(isRiskAssessmentContent(value)).toBe(false)
  })
})

describe('getCompletionIssues', () => {
  it('refuses a review date that is not in the future', () => {
    const now = new Date('2027-03-10T09:00:00Z')
    const on = (customReviewDate: string) =>
      getCompletionIssues({ ...COMPANY_DRAFT, customReviewDate }, now)
    expect(on('2027-03-10')).toEqual([{ code: 'review-date-past' }])
    expect(on('2027-03-11')).toEqual([])
  })

  it('returns no issues for a fully rated draft with location and review period', () => {
    expect(getCompletionIssues(COMPANY_DRAFT)).toEqual([])
  })

  it('reports a draft with no hazards', () => {
    expect(
      getCompletionIssues({ ...COMPANY_DRAFT, hazards: [] })
    ).toContainEqual({ code: 'no-hazards' })
  })

  it('reports a blank hazard description', () => {
    const issues = getCompletionIssues({
      ...COMPANY_DRAFT,
      hazards: [{ ...RATED_HAZARD, hazard: '   ' }]
    })
    expect(issues).toContainEqual({ code: 'empty-hazard', hazardId: 'h1' })
  })

  it('reports each missing rating per hazard', () => {
    const issues = getCompletionIssues({
      ...COMPANY_DRAFT,
      hazards: [
        { ...RATED_HAZARD, initialRating: null, residualRating: undefined }
      ]
    })
    expect(issues).toEqual([
      { code: 'unrated-hazard', hazardId: 'h1', rating: 'initial' },
      { code: 'unrated-hazard', hazardId: 'h1', rating: 'residual' }
    ])
  })

  it('reports a missing or blank company name', () => {
    expect(
      getCompletionIssues({ ...COMPANY_DRAFT, companyName: null })
    ).toContainEqual({ code: 'missing-company-name' })
    expect(
      getCompletionIssues({ ...COMPANY_DRAFT, companyName: ' ' })
    ).toContainEqual({ code: 'missing-company-name' })
  })

  it('accepts a custom review date in place of a period', () => {
    expect(
      getCompletionIssues({
        ...COMPANY_DRAFT,
        reviewPeriodMonths: null,
        customReviewDate: '2028-03-01'
      })
    ).toEqual([])
  })

  it('reports a missing or blank location', () => {
    expect(
      getCompletionIssues({ ...COMPANY_DRAFT, location: null })
    ).toContainEqual({ code: 'missing-location' })
    expect(
      getCompletionIssues({ ...COMPANY_DRAFT, location: '  ' })
    ).toContainEqual({ code: 'missing-location' })
  })

  it.each([[null], [undefined], [0], [121], [6.5]])(
    'reports review period %j as missing',
    (reviewPeriodMonths) => {
      expect(
        getCompletionIssues({ ...COMPANY_DRAFT, reviewPeriodMonths })
      ).toContainEqual({ code: 'missing-review-period' })
    }
  )
})

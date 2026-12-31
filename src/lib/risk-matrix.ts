// src/lib/risk-matrix.ts
// Pure helpers for 5×5 risk ratings and risk-assessment content (ADR-015).
// Score = likelihood × severity (1–25); bands are looked up from a matrix so
// a tenant can adjust thresholds without rewriting stored ratings.
import type {
  RiskAssessmentContent,
  RiskBand,
  RiskCompletionIssue,
  RiskHazard,
  RiskMatrix,
  RiskRating,
  RiskScaleValue
} from '@/types/risk-assessment'

import { isValidReviewPeriod } from './review-dates'

// Default matrix (plan D10), after the Mitti 5×5 risk matrix; wording is our own.
export const DEFAULT_RISK_MATRIX: RiskMatrix = {
  likelihood: [
    {
      value: 1,
      label: 'Rare',
      description: 'Only in unusual circumstances'
    },
    {
      value: 2,
      label: 'Unlikely',
      description: 'Could happen, but not expected'
    },
    {
      value: 3,
      label: 'Possible',
      description: 'Might happen at some point'
    },
    { value: 4, label: 'Likely', description: 'Will probably happen' },
    {
      value: 5,
      label: 'Almost certain',
      description: 'Expected, possibly more than once a year'
    }
  ],
  severity: [
    {
      value: 1,
      label: 'Insignificant',
      description: 'No serious injury or illness'
    },
    { value: 2, label: 'Minor', description: 'Mild injury or illness' },
    {
      value: 3,
      label: 'Significant',
      description: 'Needs medical attention, limited treatment'
    },
    {
      value: 4,
      label: 'Major',
      description: 'Irreversible injury or illness, ongoing medical care'
    },
    { value: 5, label: 'Severe', description: 'Fatality' }
  ],
  bands: [
    {
      id: 'acceptable',
      label: 'Acceptable',
      minScore: 1,
      maxScore: 4,
      action: 'Keep current controls.'
    },
    {
      id: 'adequate',
      label: 'Adequate',
      minScore: 5,
      maxScore: 9,
      action: 'Monitor, and consider further analysis.'
    },
    {
      id: 'tolerable',
      label: 'Tolerable',
      minScore: 10,
      maxScore: 16,
      action: 'Review soon and add improvements.'
    },
    {
      id: 'unacceptable',
      label: 'Unacceptable',
      minScore: 17,
      maxScore: 25,
      action: 'Stop the activity and act immediately.'
    }
  ]
}

function isRiskScaleValue(value: unknown): value is RiskScaleValue {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  )
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string'
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function isIsoDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    ISO_DATE.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  )
}

/** A custom review date picked instead of a period (YYYY-MM-DD) */
export function isValidCustomReviewDate(value: unknown): value is string {
  return isIsoDate(value)
}

export function isValidRiskRating(value: unknown): value is RiskRating {
  return (
    isObject(value) &&
    isRiskScaleValue(value.likelihood) &&
    isRiskScaleValue(value.severity)
  )
}

export function calculateRiskScore(rating: RiskRating): number {
  return rating.likelihood * rating.severity
}

export function getRiskBand(
  score: number,
  matrix: RiskMatrix = DEFAULT_RISK_MATRIX
): RiskBand {
  const band = matrix.bands.find(
    (b) => score >= b.minScore && score <= b.maxScore
  )
  if (!band) {
    throw new Error(`No risk band covers score ${score}`)
  }
  return band
}

export function getRatingBand(
  rating: RiskRating,
  matrix: RiskMatrix = DEFAULT_RISK_MATRIX
): RiskBand {
  return getRiskBand(calculateRiskScore(rating), matrix)
}

function isOptionalRating(value: unknown): boolean {
  return value === undefined || value === null || isValidRiskRating(value)
}

function isRiskHazard(value: unknown): value is RiskHazard {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.hazard === 'string' &&
    typeof value.personsAtRisk === 'string' &&
    typeof value.existingControls === 'string' &&
    typeof value.furtherActions === 'string' &&
    isOptionalRating(value.initialRating) &&
    isOptionalRating(value.residualRating)
  )
}

function isAssessmentRecord(value: unknown): boolean {
  if (value === undefined || value === null) return true
  return (
    isObject(value) &&
    typeof value.assessedById === 'string' &&
    typeof value.assessedByName === 'string' &&
    typeof value.assessedAt === 'string'
  )
}

// Shape guard for content arriving from an API body, the import script or a
// stored JSON column. Checks structure only; completeness is
// getCompletionIssues' job.
export function isRiskAssessmentContent(
  value: unknown
): value is RiskAssessmentContent {
  if (!isObject(value)) return false
  if (typeof value.processOrActivity !== 'string') return false
  if (
    !Array.isArray(value.notices) ||
    !value.notices.every((n) => typeof n === 'string')
  ) {
    return false
  }
  if (!Array.isArray(value.hazards) || !value.hazards.every(isRiskHazard)) {
    return false
  }
  const ids = value.hazards.map((h) => h.id)
  if (new Set(ids).size !== ids.length) return false
  const optionalStrings = [
    value.reference,
    value.companyName,
    value.division,
    value.location,
    value.reviewedByName
  ]
  if (!optionalStrings.every(isOptionalString)) return false
  if (
    value.customReviewDate !== undefined &&
    value.customReviewDate !== null &&
    !isIsoDate(value.customReviewDate)
  ) {
    return false
  }
  if (
    value.reviewPeriodMonths !== undefined &&
    value.reviewPeriodMonths !== null &&
    typeof value.reviewPeriodMonths !== 'number'
  ) {
    return false
  }
  return isAssessmentRecord(value.assessment)
}

// Everything that stops a company draft from being completed (plan 1.5).
// An empty list means the draft can be completed.
export function getCompletionIssues(
  content: RiskAssessmentContent,
  now: Date = new Date()
): RiskCompletionIssue[] {
  const issues: RiskCompletionIssue[] = []

  if (content.hazards.length === 0) {
    issues.push({ code: 'no-hazards' })
  }

  for (const hazard of content.hazards) {
    if (hazard.hazard.trim() === '') {
      issues.push({ code: 'empty-hazard', hazardId: hazard.id })
    }
    if (!isValidRiskRating(hazard.initialRating)) {
      issues.push({
        code: 'unrated-hazard',
        hazardId: hazard.id,
        rating: 'initial'
      })
    }
    if (!isValidRiskRating(hazard.residualRating)) {
      issues.push({
        code: 'unrated-hazard',
        hazardId: hazard.id,
        rating: 'residual'
      })
    }
  }

  if (!content.companyName || content.companyName.trim() === '') {
    issues.push({ code: 'missing-company-name' })
  }

  if (!content.location || content.location.trim() === '') {
    issues.push({ code: 'missing-location' })
  }

  if (
    !isValidReviewPeriod(content.reviewPeriodMonths) &&
    !isValidCustomReviewDate(content.customReviewDate)
  ) {
    issues.push({ code: 'missing-review-period' })
  }

  if (
    isValidCustomReviewDate(content.customReviewDate) &&
    content.customReviewDate <= now.toISOString().slice(0, 10)
  ) {
    issues.push({ code: 'review-date-past' })
  }

  return issues
}

// src/lib/risk-assessment-view.ts
// Pure helpers for the read view of a risk assessment (plan 1.3). They decide
// what the header, ratings and table columns show, so the component only renders.
import type {
  RiskAssessmentContent,
  RiskBand,
  RiskMatrix,
  RiskRating
} from '@/types/risk-assessment'

import { computeReviewDueAt } from './review-dates'
import {
  DEFAULT_RISK_MATRIX,
  calculateRiskScore,
  getRiskBand,
  isValidCustomReviewDate
} from './risk-matrix'

export interface HeaderField {
  label: string
  /** Empty when the field is not completed (library RAs, D14) */
  value: string
}

export type RatingDisplay =
  { kind: 'unrated' } | { kind: 'rated'; score: number; band: RiskBand }

// Dates print as dd/mm/yyyy (for example 27/12/2027).
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/London'
})

/** '2 years', '1 year', '18 months'; empty when there is no period */
export function formatReviewPeriod(months: number | null | undefined): string {
  if (!months) return ''
  if (months % 12 === 0) {
    const years = months / 12
    return years === 1 ? '1 year' : `${years} years`
  }
  return `${months} months`
}

/**
 * The review date the assessor picked, or the date it was completed (or
 * approved by a second person) plus the review period. Null until then, so the
 * date is never shown early.
 */
export function reviewDueDate(content: RiskAssessmentContent): Date | null {
  const { assessment } = content
  if (!assessment) return null
  const completedAt = assessment.approvedAt ?? assessment.assessedAt
  if (isValidCustomReviewDate(content.customReviewDate)) {
    return new Date(`${content.customReviewDate}T00:00:00Z`)
  }
  if (!content.reviewPeriodMonths) return null
  return computeReviewDueAt(new Date(completedAt), content.reviewPeriodMonths)
}

/** The period as the header shows it: '1 year', or the custom date picked */
function reviewPeriodText(content: RiskAssessmentContent): string {
  if (isValidCustomReviewDate(content.customReviewDate)) {
    return DATE_FORMAT.format(new Date(`${content.customReviewDate}T00:00:00Z`))
  }
  return formatReviewPeriod(content.reviewPeriodMonths)
}

/**
 * The header fields in the agreed order. Company name, division, location,
 * reference and so on are blank on library RAs. The date and assessor fill in
 * when a company completes the RA. A reviewDueAt, when given, is the next
 * review date: a review without changes moves only that.
 */
export function headerFields(
  content: RiskAssessmentContent,
  reviewDueAt?: Date | string | null
): HeaderField[] {
  const due = reviewDueAt ? new Date(reviewDueAt) : reviewDueDate(content)
  return [
    { label: 'Company name', value: content.companyName ?? '' },
    { label: 'Division', value: content.division ?? '' },
    { label: 'Location', value: content.location ?? '' },
    {
      label: 'Activity / task',
      value: content.processOrActivity
    },
    { label: 'Reference Number', value: content.reference ?? '' },
    {
      label: 'Next review date',
      value: due ? DATE_FORMAT.format(due) : ''
    },
    { label: 'Maximum Review Period', value: reviewPeriodText(content) },
    { label: 'Assessed By', value: content.assessment?.assessedByName ?? '' },
    { label: 'Reviewed By', value: content.reviewedByName ?? '' }
  ]
}

/**
 * How a rating shows: unrated on a library RA, or its score and band once a
 * company has rated it.
 */
export function ratingDisplay(
  rating: RiskRating | null | undefined,
  matrix: RiskMatrix = DEFAULT_RISK_MATRIX
): RatingDisplay {
  if (!rating) return { kind: 'unrated' }
  return {
    kind: 'rated',
    score: calculateRiskScore(rating),
    band: getRiskBand(calculateRiskScore(rating), matrix)
  }
}

/**
 * Why a document cannot be signed now, or null. readVersion is the template
 * version the signer was sent; older clients send none.
 */
export function getSigningBlock(
  template: {
    sourceType?: string
    version?: number
    riskAssessment?: RiskAssessmentContent | null
  },
  readVersion: unknown
): { error: string; versionError?: true } | null {
  if (
    template.sourceType === 'risk-assessment' &&
    !template.riskAssessment?.assessment
  ) {
    return { error: 'This risk assessment is not ready to sign.' }
  }
  if (readVersion != null && readVersion !== template.version) {
    return {
      error: 'This document has been updated. Please read the new version.',
      versionError: true
    }
  }
  return null
}

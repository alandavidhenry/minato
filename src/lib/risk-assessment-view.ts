// src/lib/risk-assessment-view.ts
// Pure helpers for the read view of a risk assessment (plan 1.3). They decide
// what the header, notes, ratings and signature blocks show, so the component
// only renders.
import type {
  RiskAssessmentContent,
  RiskBand,
  RiskMatrix,
  RiskRating,
  SignatureBlock
} from '@/types/risk-assessment'

import {
  DEFAULT_RISK_MATRIX,
  calculateRiskScore,
  getRiskBand
} from './risk-matrix'

export interface HeaderField {
  label: string
  /** Empty when the field is not completed (library RAs, D14) */
  value: string
}

export type RatingDisplay =
  { kind: 'unrated' } | { kind: 'rated'; score: number; band: RiskBand }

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
 * The header fields in the order every RA uses (D13). Location, date and
 * assessor are blank on library RAs and filled in when a company completes one.
 */
export function headerFields(content: RiskAssessmentContent): HeaderField[] {
  const assessedAt = content.assessment?.assessedAt
  return [
    { label: 'Location', value: content.location ?? '' },
    {
      label: 'Assessment of Process / Risk',
      value: content.processOrActivity
    },
    { label: 'Reference Number', value: content.reference ?? '' },
    {
      label: 'Date of Assessment / Last Review',
      value: assessedAt ? DATE_FORMAT.format(new Date(assessedAt)) : ''
    },
    {
      label: 'Maximum Review Period',
      value: formatReviewPeriod(content.reviewPeriodMonths)
    },
    { label: 'Assessed By', value: content.assessment?.assessedByName ?? '' }
  ]
}

/** Notes as separate non-empty lines */
export function notesLines(content: RiskAssessmentContent): string[] {
  return (content.notes ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

/** One block, or the one or two blocks the template has (D20) */
export function signatureBlocksOf(
  content: RiskAssessmentContent
): SignatureBlock[] {
  const blocks = content.signatureBlocks ?? []
  return blocks.length > 0 ? blocks.slice(0, 2) : [{ role: null }]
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

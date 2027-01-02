// src/types/risk-assessment.ts
// Structured content of a 'risk-assessment' DocumentTemplate, stored as JSON
// in DocumentTemplate.riskAssessment (ADR-015).
//
// A library RA holds generic hazards and controls only. A company copy adds
// location, ratings and review period while in draft, and the assessment
// block (assessor and date) when it is completed. See
// docs/roadmap/plan-small-market.md for the lifecycle.

/** A point on a 1–5 scale of the 5×5 matrix */
export type RiskScaleValue = 1 | 2 | 3 | 4 | 5

/**
 * Raw 5×5 rating. Only likelihood and severity are stored. Score and band
 * are derived on display, so a tenant's band thresholds can change without
 * rewriting stored ratings.
 */
export interface RiskRating {
  likelihood: RiskScaleValue
  severity: RiskScaleValue
}

export interface RiskHazard {
  id: string
  hazard: string
  personsAtRisk: string
  existingControls: string
  furtherActions: string
  /** Rating before further actions. Unset on library RAs. */
  initialRating?: RiskRating | null
  /** Rating after further actions. Unset on library RAs. */
  residualRating?: RiskRating | null
}

/** Set when a company RA is completed: the assessor becomes its owner. */
export interface RiskAssessmentRecord {
  assessedById: string
  /** Name as it should print, captured at completion */
  assessedByName: string
  /** ISO date-time of completion */
  assessedAt: string
  /** The second person, when the company requires one. Never the assessor. */
  approvedById?: string
  approvedByName?: string
  approvedAt?: string
}

/** Waiting for a second person. Nobody can edit it until they decide. */
export interface RiskAssessmentSubmission {
  submittedById: string
  /** Becomes the assessor's printed name once approved */
  submittedByName: string
  submittedAt: string
  /** Needed for a new version only */
  changeReason: string | null
}

/** Why an approver sent it back */
export interface RiskAssessmentReturn {
  returnedByName: string
  returnedAt: string
  comment: string
}

export interface RiskAssessmentContent {
  /** Library reference, e.g. 'RA066'. Used as the import key. */
  reference?: string | null
  processOrActivity: string
  /** Full-width notices shown above the hazard table */
  notices: string[]
  hazards: RiskHazard[]
  /** Company name, e.g. 'Tasty Foods Ltd'. Company RAs only. */
  companyName?: string | null
  /** Optional division of the company, e.g. 'Labs'. Company RAs only. */
  division?: string | null
  /** Site or area assessed, e.g. 'Warehouse'. Company RAs only. */
  location?: string | null
  /**
   * Review period in months. A library RA carries the Maximum Review Period
   * from its template as the standard. A company RA's value is the one the
   * assessor chose. It is kept in the content because it must be set
   * explicitly (the DocumentTemplate column always has a default); copied to
   * the column on completion.
   */
  reviewPeriodMonths?: number | null
  /**
   * Review date the assessor picked instead of a period ('custom date picker'),
   * as YYYY-MM-DD. When set it replaces reviewPeriodMonths.
   */
  customReviewDate?: string | null
  assessment?: RiskAssessmentRecord | null
  /** Print name of the optional second signatory. Company RAs only. */
  reviewedByName?: string | null
  /**
   * The customer's own notes, shown below the header fields. Imported
   * templates leave it empty (D23).
   */
  notes?: string | null
}

export type RiskBandId =
  'acceptable' | 'adequate' | 'tolerable' | 'unacceptable'

export interface RiskBand {
  id: RiskBandId
  label: string
  /** Inclusive score range */
  minScore: number
  maxScore: number
  action: string
}

export interface RiskScaleLevel {
  value: RiskScaleValue
  label: string
  description: string
}

/** Descriptors and bands for the 5×5 matrix (tenant-adjustable later) */
export interface RiskMatrix {
  likelihood: RiskScaleLevel[]
  severity: RiskScaleLevel[]
  bands: RiskBand[]
}

/** Something that stops a company draft from being completed */
export type RiskCompletionIssue =
  | { code: 'no-hazards' }
  | { code: 'empty-hazard'; hazardId: string }
  | {
      code: 'unrated-hazard'
      hazardId: string
      rating: 'initial' | 'residual'
    }
  | { code: 'missing-company-name' }
  | { code: 'missing-location' }
  | { code: 'missing-review-period' }
  | { code: 'review-date-past' }

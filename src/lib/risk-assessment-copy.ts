// src/lib/risk-assessment-copy.ts
// Builds a company's own copy of a library RA ("Use for my company", plan 1.5).
// The copy keeps the library text but starts unrated, with no location and no
// assessor. Pure, so the route only fetches and saves.
import type { RiskAssessmentContent } from '@/types/risk-assessment'

const DEFAULT_REVIEW_PERIOD_MONTHS = 12

/**
 * The content of a new company draft made from a library RA. Hazards and
 * notices are copied, not shared, so editing the company copy never changes
 * the library. Notes start empty (D23): they are for the customer's own use.
 */
export function companyCopyContent(
  library: RiskAssessmentContent,
  companyName: string
): RiskAssessmentContent {
  return {
    reference: library.reference ?? null,
    processOrActivity: library.processOrActivity,
    notices: [...library.notices],
    notes: '',
    hazards: library.hazards.map((hazard) => ({
      id: hazard.id,
      hazard: hazard.hazard,
      personsAtRisk: hazard.personsAtRisk,
      existingControls: hazard.existingControls,
      furtherActions: hazard.furtherActions,
      initialRating: null,
      residualRating: null
    })),
    companyName,
    division: null,
    location: null,
    reviewPeriodMonths:
      library.reviewPeriodMonths ?? DEFAULT_REVIEW_PERIOD_MONTHS,
    customReviewDate: null,
    assessment: null,
    reviewedByName: null
  }
}

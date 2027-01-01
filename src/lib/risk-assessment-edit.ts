// src/lib/risk-assessment-edit.ts
// Immutable edits to a company RA's content, used by the editor (plan 1.5).
// Each function returns a new object, so the editor can keep the last saved
// version for dirty checks and undo.
import type {
  RiskAssessmentContent,
  RiskHazard,
  RiskRating,
  RiskScaleValue
} from '@/types/risk-assessment'

export type RatingField = 'initialRating' | 'residualRating'

/** Header fields the editor can change. Assessor and dates are not here. */
export type HeaderPatch = Partial<
  Pick<
    RiskAssessmentContent,
    | 'companyName'
    | 'division'
    | 'location'
    | 'processOrActivity'
    | 'reference'
    | 'reviewPeriodMonths'
    | 'notes'
  >
>

export function updateHeader(
  content: RiskAssessmentContent,
  patch: HeaderPatch
): RiskAssessmentContent {
  return { ...content, ...patch }
}

export function setNotice(
  content: RiskAssessmentContent,
  index: number,
  text: string
): RiskAssessmentContent {
  return {
    ...content,
    notices: content.notices.map((notice, i) => (i === index ? text : notice))
  }
}

export function addNotice(
  content: RiskAssessmentContent
): RiskAssessmentContent {
  return { ...content, notices: [...content.notices, ''] }
}

export function removeNotice(
  content: RiskAssessmentContent,
  index: number
): RiskAssessmentContent {
  return {
    ...content,
    notices: content.notices.filter((_, i) => i !== index)
  }
}

function emptyHazard(id: string): RiskHazard {
  return {
    id,
    hazard: '',
    personsAtRisk: '',
    existingControls: '',
    furtherActions: '',
    initialRating: null,
    residualRating: null
  }
}

/** Appends an empty, unrated hazard. The caller supplies the new id. */
export function addHazard(
  content: RiskAssessmentContent,
  id: string
): RiskAssessmentContent {
  return { ...content, hazards: [...content.hazards, emptyHazard(id)] }
}

export function removeHazard(
  content: RiskAssessmentContent,
  id: string
): RiskAssessmentContent {
  return {
    ...content,
    hazards: content.hazards.filter((hazard) => hazard.id !== id)
  }
}

export function updateHazard(
  content: RiskAssessmentContent,
  id: string,
  patch: Partial<Omit<RiskHazard, 'id'>>
): RiskAssessmentContent {
  return {
    ...content,
    hazards: content.hazards.map((hazard) =>
      hazard.id === id ? { ...hazard, ...patch } : hazard
    )
  }
}

/**
 * Sets or clears one rating on one hazard. Only complete ratings are
 * stored; the editor holds half-picked values until both are chosen.
 */
export function setHazardRating(
  content: RiskAssessmentContent,
  id: string,
  field: RatingField,
  rating: RiskRating | null
): RiskAssessmentContent {
  return updateHazard(content, id, { [field]: rating } as Partial<RiskHazard>)
}

/**
 * One pick in a likelihood or severity picker. A rating is saved only once
 * both values are known, so the first pick is held in `picked` until then.
 */
export function pickRatingValue(
  picked: Partial<RiskRating>,
  field: keyof RiskRating,
  value: RiskScaleValue
): { complete: RiskRating | null; picked: Partial<RiskRating> } {
  const next: Partial<RiskRating> = { ...picked, [field]: value }
  if (next.likelihood && next.severity) {
    return {
      complete: { likelihood: next.likelihood, severity: next.severity },
      picked: {}
    }
  }
  return { complete: null, picked: next }
}

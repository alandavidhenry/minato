// Drafts a risk assessment with one AI model, then has another check it. Used
// by companies and by the owner test page, so a test shows what customers get.
import {
  draftRiskAssessment,
  type DraftBrief,
  type DraftResult
} from './risk-assessment-draft'
import { reviewDraft, type ReviewResult } from './risk-assessment-review'

/** The check's findings and use. Its content is merged into the draft. */
export type ReviewOutcome = Omit<ReviewResult, 'content'>

export interface GenerationResult extends DraftResult {
  /** Null when the check failed. The draft is still worth having. */
  review: ReviewOutcome | null
  reviewError: string | null
  draftMs: number
  reviewMs: number
}

export async function generateRiskAssessment(
  brief: DraftBrief,
  /** Null on the owner test page: only the library is used */
  company: { id: string; name: string } | null,
  models: { draft?: string; review?: string } = {}
): Promise<GenerationResult> {
  const start = Date.now()
  const draft = await draftRiskAssessment(brief, company, models.draft)
  const drafted = Date.now()

  const result = {
    ...draft,
    review: null,
    reviewError: null,
    draftMs: drafted - start
  }
  try {
    const { content, ...review } = await reviewDraft(
      brief,
      draft.content,
      models.review
    )
    return { ...result, content, review, reviewMs: Date.now() - drafted }
  } catch (error) {
    console.error('Error checking risk assessment draft:', error)
    return {
      ...result,
      reviewError: error instanceof Error ? error.message : 'Unknown error',
      reviewMs: Date.now() - drafted
    }
  }
}

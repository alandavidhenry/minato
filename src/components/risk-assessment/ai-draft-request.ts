// The calls and messages behind drafting a risk assessment with AI
import type { DraftBrief } from '@/lib/risk-assessment-brief'

export const AI_DRAFT_API = '/api/customer/admin/risk-assessments/draft'

export interface AiAllowance {
  available: boolean
  used: number
  limit: number
}

/** Why a draft cannot be made now, or null when it can */
export function aiBlockedReason(allowance: AiAllowance | null): string | null {
  if (!allowance) return null
  if (!allowance.available) return 'Drafting with AI is not set up yet.'
  if (allowance.used >= allowance.limit) {
    return `You have used all ${allowance.limit} AI drafts this month.`
  }
  return null
}

export type AiDraftResult =
  { ok: true; id: string } | { ok: false; error: string }

export async function requestAiDraft(
  brief: DraftBrief
): Promise<AiDraftResult> {
  if (!brief.activity.trim()) {
    return { ok: false, error: 'Describe the activity to assess.' }
  }
  try {
    const res = await fetch(AI_DRAFT_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(brief)
    })
    // A gateway timeout returns a page, not JSON
    const body = await res.json().catch(() => ({}))
    if (res.ok && body.id) return { ok: true, id: body.id }
    return {
      ok: false,
      error: body.error ?? 'The draft could not be made. Please try again.'
    }
  } catch {
    return { ok: false, error: 'Check your connection and try again.' }
  }
}

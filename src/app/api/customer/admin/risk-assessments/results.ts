// Turns a refusal from company-risk-assessments into a response
import { NextResponse } from 'next/server'

import type { RiskCompletionIssue } from '@/types/risk-assessment'

import { fail } from './validation'

const FAILURES = {
  'not-found': ['Risk assessment not found', 404],
  conflict: [
    'Someone else changed this risk assessment. Reload to see their changes.',
    409
  ],
  'no-changes': ['There are no changes to complete.', 409],
  'missing-change-reason': ['A reason for the change is required', 400],
  'missing-comment': ['Say what needs to change', 400],
  'awaiting-approval': [
    'This risk assessment is waiting for approval. Reload to see it.',
    409
  ],
  'needs-approval': [
    'Your company needs a second person to approve this. Send it for approval.',
    409
  ],
  'approval-not-required': [
    'Your company does not need a second approval. Reload, then complete it.',
    409
  ],
  'not-submitted': [
    'This risk assessment is no longer waiting for approval. Reload to see it.',
    409
  ],
  'own-submission': [
    'You sent this for approval, so someone else must approve it.',
    403
  ]
} as const

export function failResult(
  result:
    | { ok: false; reason: keyof typeof FAILURES }
    | { ok: false; reason: 'incomplete'; issues: RiskCompletionIssue[] }
): NextResponse {
  if (result.reason === 'incomplete') {
    return NextResponse.json(
      {
        error: 'This risk assessment is not complete yet.',
        issues: result.issues
      },
      { status: 422 }
    )
  }
  const [message, status] = FAILURES[result.reason]
  return fail(message, status)
}

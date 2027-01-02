import type { DraftReview } from '@/types/ai-draft-review'

import { DraftReviewFindings } from './draft-review-findings'

export interface AiDraftDetails {
  createdAt: string
  sources: { title: string; reference: string | null }[]
  /** Null when the second AI could not check it. Missing on older drafts. */
  review?: DraftReview | null
}

export function AiDraftNotice({
  aiDraft
}: {
  readonly aiDraft: AiDraftDetails
}) {
  return (
    <div className='space-y-2 rounded-md border border-border bg-muted p-3 text-sm'>
      <p>
        Drafted by AI. Check that nothing is missing and that each control is
        really in place, then rate every hazard.
      </p>
      {aiDraft.review && <DraftReviewFindings review={aiDraft.review} />}
      {aiDraft.review === null && (
        <p>The second AI could not check this draft, so take extra care.</p>
      )}
      {aiDraft.sources.length > 0 && (
        <details>
          <summary className='cursor-pointer font-medium'>Based on</summary>
          <ul className='mt-2 list-disc space-y-1 pl-5'>
            {aiDraft.sources.map((source, index) => (
              <li key={index}>
                {source.title}
                {source.reference && ` (${source.reference})`}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

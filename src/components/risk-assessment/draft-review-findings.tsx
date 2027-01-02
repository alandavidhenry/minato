import type { DraftReview } from '@/types/ai-draft-review'

/** What the second AI found. Used for drafts and on the owner test page. */
export function DraftReviewFindings({
  review
}: {
  readonly review: DraftReview
}) {
  const { addedHazards, concerns } = review
  if (addedHazards.length === 0 && concerns.length === 0) {
    return (
      <p>
        A second AI checked it and found nothing to add. It can miss things.
      </p>
    )
  }
  return (
    <div className='space-y-2'>
      {addedHazards.length > 0 && (
        <div>
          <p className='font-medium'>
            Hazards a second AI added, at the end of the list
          </p>
          <ul className='mt-1 list-disc space-y-1 pl-5'>
            {addedHazards.map((hazard, index) => (
              <li key={index}>{hazard}</li>
            ))}
          </ul>
        </div>
      )}
      {concerns.length > 0 && (
        <div>
          <p className='font-medium'>Points to check</p>
          <ul className='mt-1 list-disc space-y-1 pl-5'>
            {concerns.map(({ hazard, problem }, index) => (
              <li key={index}>
                {hazard && `${hazard}: `}
                {problem}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

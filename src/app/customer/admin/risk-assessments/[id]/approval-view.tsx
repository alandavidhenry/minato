'use client'

// An assessment waiting for a second person: read it, then approve it or send
// it back. Nobody can edit it here.
import { useState, type FormEvent } from 'react'

import { RiskAssessmentView } from '@/components/risk-assessment/risk-assessment-view'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { RiskAssessmentText } from '@/lib/company-risk-assessments'
import type { RiskAssessmentSubmission } from '@/types/risk-assessment'

import { QuestionList } from './question-list'

export function ApprovalView({
  text,
  submission,
  isOwn,
  canApprove,
  onApprove,
  onSendBack
}: {
  readonly text: RiskAssessmentText
  readonly submission: RiskAssessmentSubmission
  /** The person looking is the one who sent it */
  readonly isOwn: boolean
  readonly canApprove: boolean
  readonly onApprove: () => Promise<void>
  /** Without a comment, the sender takes it back */
  readonly onSendBack: (comment?: string) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [commenting, setCommenting] = useState(false)
  const [comment, setComment] = useState('')

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }

  function sendBack(event: FormEvent) {
    event.preventDefault()
    void run(() => onSendBack(comment.trim()))
  }

  return (
    <div className='space-y-6'>
      <div className='space-y-3 rounded-md border border-border bg-muted p-3 text-sm'>
        <p>
          {isOwn ? 'You' : submission.submittedByName} sent this for approval on{' '}
          {new Date(submission.submittedAt).toLocaleDateString('en-GB')}.
          {isOwn && ' Someone else must approve it.'}
        </p>
        {submission.changeReason && (
          <p>Reason for the change: {submission.changeReason}</p>
        )}
        {isOwn && (
          <Button
            variant='outline'
            size='sm'
            disabled={busy}
            onClick={() => run(() => onSendBack())}
          >
            Take back to edit
          </Button>
        )}
        {!isOwn && canApprove && !commenting && (
          <div className='flex flex-wrap gap-2'>
            <Button size='sm' disabled={busy} onClick={() => run(onApprove)}>
              Approve
            </Button>
            <Button
              variant='outline'
              size='sm'
              disabled={busy}
              onClick={() => setCommenting(true)}
            >
              Send back
            </Button>
          </div>
        )}
        {!isOwn && canApprove && commenting && (
          <form onSubmit={sendBack} className='space-y-2'>
            <Label htmlFor='ra-send-back'>What needs to change?</Label>
            <Textarea
              id='ra-send-back'
              required
              autoFocus
              maxLength={1000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
            <div className='flex flex-wrap gap-2'>
              <Button
                type='submit'
                size='sm'
                disabled={busy || !comment.trim()}
              >
                Send back
              </Button>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                disabled={busy}
                onClick={() => setCommenting(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
      <RiskAssessmentView title={text.title} content={text.content} />
      <QuestionList questions={text.questions} />
    </div>
  )
}

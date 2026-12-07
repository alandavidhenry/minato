'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { TemplateReviewerSelect } from '@/components/template-reviewer-select'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface PublishVersionDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly templateTitle: string
  readonly isSubmitting: boolean
  // Set on tenant-library templates: the new version waits for a reviewer's approval
  readonly reviewersEndpoint?: string
  readonly onConfirm: (changeReason: string, reviewerIds: string[]) => void
}

export function PublishVersionDialog({
  open,
  onOpenChange,
  templateTitle,
  isSubmitting,
  reviewersEndpoint,
  onConfirm
}: PublishVersionDialogProps) {
  const [changeReason, setChangeReason] = useState('')
  const [reviewerIds, setReviewerIds] = useState<string[]>([])

  useEffect(() => {
    if (open) {
      setChangeReason('')
      setReviewerIds([])
    }
  }, [open])

  const needsReviewers = Boolean(reviewersEndpoint)
  const canConfirm =
    changeReason.trim().length > 0 &&
    (!needsReviewers || reviewerIds.length > 0)

  function handleConfirm() {
    if (!canConfirm) return
    onConfirm(changeReason.trim(), reviewerIds)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-[480px]'>
        <DialogHeader>
          <DialogTitle>
            {needsReviewers
              ? 'Submit New Version for Review'
              : 'Publish New Version'}
          </DialogTitle>
          <DialogDescription>
            {needsReviewers
              ? `A reviewer must approve the new version of "${templateTitle}" before it is published. Once approved, fresh assignment cycles are created for all currently assigned companies.`
              : `Publishing a new version of "${templateTitle}" will create fresh assignment cycles for all currently assigned companies. Old completions remain as historical records.`}
          </DialogDescription>
        </DialogHeader>

        <div className='grid gap-2 py-2'>
          <Label htmlFor='change-reason'>Reason for change</Label>
          <Textarea
            id='change-reason'
            value={changeReason}
            onChange={(e) => setChangeReason(e.target.value)}
            placeholder='e.g. New COSHH regulation April 2026'
            disabled={isSubmitting}
            rows={3}
          />
          <p className='text-xs text-muted-foreground'>
            Shown in the template&apos;s version history for auditors and
            company admins.
          </p>
        </div>

        {needsReviewers && reviewersEndpoint && (
          <div className='grid gap-2 py-2'>
            <Label htmlFor='publish-reviewers'>Reviewers</Label>
            <TemplateReviewerSelect
              id='publish-reviewers'
              endpoint={reviewersEndpoint}
              value={reviewerIds}
              onChange={setReviewerIds}
              disabled={isSubmitting}
            />
            <p className='text-xs text-muted-foreground'>
              Any one selected reviewer can approve it. You cannot approve your
              own change.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button
            type='button'
            variant='outline'
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type='button'
            onClick={handleConfirm}
            disabled={isSubmitting || !canConfirm}
          >
            {isSubmitting ? (
              <>
                <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                {needsReviewers ? 'Submitting...' : 'Publishing...'}
              </>
            ) : needsReviewers ? (
              'Submit for review'
            ) : (
              'Publish'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

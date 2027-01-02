'use client'

// Shows what is missing, or asks the assessor to confirm and complete
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { getCompletionIssues } from '@/lib/risk-matrix'
import type {
  RiskAssessmentContent,
  RiskCompletionIssue
} from '@/types/risk-assessment'

import { describeIssue } from './completion-issues'

interface CompleteDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly content: RiskAssessmentContent
  readonly assessorName: string
  readonly isNewVersion: boolean
  /** Sends it to a second person in place of completing it */
  readonly needsApproval?: boolean
  /** Resolves with what the server found missing, if anything */
  readonly onConfirm: (reason: string) => Promise<RiskCompletionIssue[] | void>
}

export function CompleteDialog({
  open,
  onOpenChange,
  content,
  assessorName,
  isNewVersion,
  needsApproval = false,
  onConfirm
}: CompleteDialogProps) {
  const [confirmed, setConfirmed] = useState(false)
  const [reason, setReason] = useState('')
  const [serverIssues, setServerIssues] = useState<RiskCompletionIssue[]>([])
  const [busy, setBusy] = useState(false)
  const target = useRef<string | null>(null)

  useEffect(() => {
    if (!open) return
    setConfirmed(false)
    setServerIssues([])
  }, [open])

  const found = open ? getCompletionIssues(content) : []
  const issues = (found.length > 0 ? found : serverIssues).map((issue) =>
    describeIssue(issue, content)
  )

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      setServerIssues((await onConfirm(reason.trim())) ?? [])
    } finally {
      setBusy(false)
    }
  }

  // Moves to the chosen field once the dialog has closed
  function focusTarget(event: Event) {
    const element = target.current && document.getElementById(target.current)
    target.current = null
    if (!element) return
    event.preventDefault()
    element.scrollIntoView({ block: 'center' })
    element.focus({ preventScroll: true })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className='max-h-[90vh] overflow-y-auto'
        onCloseAutoFocus={focusTarget}
      >
        <DialogHeader>
          <DialogTitle>
            {needsApproval ? 'Send for approval' : 'Complete risk assessment'}
          </DialogTitle>
          <DialogDescription>
            {issues.length > 0
              ? 'Add these first.'
              : `Assessor: ${assessorName}`}
          </DialogDescription>
        </DialogHeader>

        {issues.length > 0 ? (
          <ul className='list-disc space-y-1 pl-5 text-sm'>
            {issues.map((issue) => (
              <li key={issue.targetId}>
                <a
                  href={`#${issue.targetId}`}
                  className='underline'
                  onClick={(event) => {
                    event.preventDefault()
                    target.current = issue.targetId
                    onOpenChange(false)
                  }}
                >
                  {issue.label}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <form onSubmit={submit} className='space-y-4'>
            {isNewVersion && (
              <div className='space-y-1'>
                <Label htmlFor='ra-change-reason'>Reason for the change</Label>
                <Textarea
                  id='ra-change-reason'
                  required
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            )}
            <div className='flex items-start gap-2'>
              <Checkbox
                id='ra-confirm'
                checked={confirmed}
                onCheckedChange={(checked) => setConfirmed(checked === true)}
              />
              <Label htmlFor='ra-confirm' className='font-normal'>
                I confirm this assessment is suitable and sufficient
              </Label>
            </div>
            <DialogFooter>
              <Button
                type='submit'
                disabled={
                  busy || !confirmed || (isNewVersion && !reason.trim())
                }
              >
                {needsApproval
                  ? busy
                    ? 'Sending…'
                    : 'Send for approval'
                  : busy
                    ? 'Completing…'
                    : 'Complete'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

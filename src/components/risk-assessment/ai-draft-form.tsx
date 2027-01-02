'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import type { DraftBrief } from '@/lib/risk-assessment-brief'

import {
  aiBlockedReason,
  requestAiDraft,
  type AiAllowance
} from './ai-draft-request'
import { useAiAllowance } from './ai-use-allowance'
import { BriefFields, EMPTY_BRIEF } from './brief-fields'
import { useUnsavedWarning } from './use-unsaved-warning'

export function AiDraftFields({
  brief,
  error,
  submitting,
  allowance,
  onChange,
  onSubmit
}: {
  readonly brief: DraftBrief
  readonly error: string | null
  readonly submitting: boolean
  readonly allowance: AiAllowance | null
  readonly onChange: (key: keyof DraftBrief, value: string) => void
  readonly onSubmit: (event: FormEvent) => void
}) {
  const blocked = aiBlockedReason(allowance)

  return (
    <form noValidate onSubmit={onSubmit} className='space-y-4'>
      <p className='rounded-md border border-border bg-muted p-3 text-sm'>
        Do not enter names or health details.
      </p>

      <BriefFields brief={brief} disabled={submitting} onChange={onChange} />

      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {error}
        </p>
      )}

      <div className='flex flex-wrap items-center gap-3'>
        <Button type='submit' disabled={submitting || blocked !== null}>
          {submitting ? 'Drafting…' : 'Draft with AI'}
        </Button>
        {blocked ? (
          <p className='text-sm text-muted-foreground'>{blocked}</p>
        ) : (
          allowance && (
            <p className='text-sm text-muted-foreground'>
              {allowance.limit - allowance.used} of {allowance.limit} drafts
              left this month
            </p>
          )
        )}
      </div>

      <p aria-live='polite' className='text-sm'>
        {submitting &&
          'Drafting your risk assessment, then checking it with a second AI. This can take up to four minutes. Stay on this page.'}
      </p>
    </form>
  )
}

export function AiDraftForm() {
  const router = useRouter()
  const { allowance, refresh } = useAiAllowance()
  const [brief, setBrief] = useState(EMPTY_BRIEF)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const mounted = useRef(true)

  useUnsavedWarning(submitting)

  // Someone who has left the page must not be pulled back to the draft
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    const result = await requestAiDraft(brief)
    if (!mounted.current) return
    if (result.ok) {
      router.push(`/customer/admin/risk-assessments/${result.id}`)
      return
    }
    setError(result.error)
    setSubmitting(false)
    refresh()
  }

  return (
    <AiDraftFields
      brief={brief}
      error={error}
      submitting={submitting}
      allowance={allowance}
      onChange={(key, value) =>
        setBrief((current) => ({ ...current, [key]: value }))
      }
      onSubmit={submit}
    />
  )
}

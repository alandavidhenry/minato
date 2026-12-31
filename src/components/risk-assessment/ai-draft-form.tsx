'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { BRIEF_LIMITS, type DraftBrief } from '@/lib/risk-assessment-brief'

import {
  aiBlockedReason,
  requestAiDraft,
  type AiAllowance
} from './ai-draft-request'
import { useAiAllowance } from './ai-use-allowance'
import { useUnsavedWarning } from './use-unsaved-warning'

const EMPTY: DraftBrief = {
  activity: '',
  location: '',
  peopleAtRisk: '',
  equipment: '',
  knownHazards: ''
}

const FIELDS: {
  key: keyof DraftBrief
  label: string
  rows: number
  placeholder?: string
}[] = [
  {
    key: 'activity',
    label: 'What is the activity?',
    rows: 2,
    placeholder: 'For example: unloading pallets from a lorry with a forklift'
  },
  { key: 'location', label: 'Where is it done?', rows: 2 },
  { key: 'peopleAtRisk', label: 'Who could be harmed?', rows: 2 },
  { key: 'equipment', label: 'Equipment and substances', rows: 3 },
  {
    key: 'knownHazards',
    label: 'Known hazards, and controls you already have',
    rows: 5
  }
]

// The counter appears once this much of the limit is used
const COUNTER_FROM = 0.8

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

      <fieldset disabled={submitting} className='space-y-4'>
        {FIELDS.map(({ key, label, rows, placeholder }) => {
          const id = `ai-brief-${key}`
          const limit = BRIEF_LIMITS[key]
          const nearLimit = brief[key].length >= limit * COUNTER_FROM
          return (
            <div key={key} className='space-y-1.5'>
              <Label htmlFor={id}>
                {label}
                {key === 'activity' && ' (required)'}
              </Label>
              <Textarea
                id={id}
                rows={rows}
                maxLength={limit}
                required={key === 'activity'}
                placeholder={placeholder}
                value={brief[key]}
                aria-describedby={nearLimit ? `${id}-count` : undefined}
                onChange={(event) => onChange(key, event.target.value)}
              />
              {nearLimit && (
                <p id={`${id}-count`} className='text-xs text-muted-foreground'>
                  {brief[key].length} of {limit} characters
                </p>
              )}
            </div>
          )
        })}
      </fieldset>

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
          'Drafting your risk assessment. This can take up to two minutes. Stay on this page.'}
      </p>
    </form>
  )
}

export function AiDraftForm() {
  const router = useRouter()
  const { allowance, refresh } = useAiAllowance()
  const [brief, setBrief] = useState(EMPTY)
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

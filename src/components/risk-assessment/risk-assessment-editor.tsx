'use client'

// Editor for a company's own copy of a risk assessment (plan 1.5). Text and
// header fields are edited freely. Each hazard gets an initial and a residual
// rating on the 5×5 matrix. Changes are kept in the page until Save, which
// sends the whole content to the template API.
import { Plus, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { BAND_CLASSES } from '@/components/risk-assessment/risk-assessment-view'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/use-toast'
import { isValidReviewPeriod } from '@/lib/review-dates'
import {
  type RatingField,
  type HeaderPatch,
  addHazard,
  addNotice,
  pickRatingValue,
  removeHazard,
  removeNotice,
  setHazardRating,
  setNotice,
  updateHazard,
  updateHeader
} from '@/lib/risk-assessment-edit'
import { ratingDisplay } from '@/lib/risk-assessment-view'
import { DEFAULT_RISK_MATRIX } from '@/lib/risk-matrix'
import type {
  RiskAssessmentContent,
  RiskHazard,
  RiskRating,
  RiskScaleValue
} from '@/types/risk-assessment'

const SCALE: RiskScaleValue[] = [1, 2, 3, 4, 5]

interface RiskAssessmentEditorProps {
  readonly templateId: string
  readonly initialTitle: string
  readonly initialContent: RiskAssessmentContent
}

/** Half-picked ratings, keyed by hazard id and rating field */
type Picks = Record<string, Partial<RiskRating>>

function pickKey(hazardId: string, field: RatingField) {
  return `${hazardId}:${field}`
}

function snapshot(title: string, content: RiskAssessmentContent) {
  return JSON.stringify({ title, content })
}

export function RiskAssessmentEditor({
  templateId,
  initialTitle,
  initialContent
}: RiskAssessmentEditorProps) {
  const [title, setTitle] = useState(initialTitle)
  const [content, setContent] = useState(initialContent)
  const [picks, setPicks] = useState<Picks>({})
  const [saved, setSaved] = useState(() =>
    snapshot(initialTitle, initialContent)
  )
  const [saving, setSaving] = useState(false)

  const isDirty = snapshot(title, content) !== saved
  const reviewPeriodValid =
    content.reviewPeriodMonths == null ||
    isValidReviewPeriod(content.reviewPeriodMonths)

  function edit(next: RiskAssessmentContent) {
    setContent(next)
  }

  function header(patch: HeaderPatch) {
    edit(updateHeader(content, patch))
  }

  function pickRating(
    hazard: RiskHazard,
    field: RatingField,
    rating: RiskRating | null
  ) {
    if (rating) {
      edit(setHazardRating(content, hazard.id, field, rating))
    }
  }

  // Picks one value of a rating. The rating is saved only when both are known.
  function choose(
    hazard: RiskHazard,
    field: RatingField,
    part: keyof RiskRating,
    value: RiskScaleValue
  ) {
    const key = pickKey(hazard.id, field)
    const base = hazard[field] ?? picks[key] ?? {}
    const result = pickRatingValue(base, part, value)

    setPicks((current) => {
      const next = { ...current }
      if (result.complete) {
        delete next[key]
      } else {
        next[key] = result.picked
      }
      return next
    })
    if (result.complete) {
      pickRating(hazard, field, result.complete)
    }
  }

  function clear(hazard: RiskHazard, field: RatingField) {
    setPicks((current) => {
      const next = { ...current }
      delete next[pickKey(hazard.id, field)]
      return next
    })
    pickRating(hazard, field, null)
  }

  async function save() {
    setSaving(true)
    try {
      const res = await fetch(`/api/customer/admin/templates/${templateId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, riskAssessment: content })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast({
          title: 'Could not save',
          description: body.error ?? 'Please try again.',
          variant: 'destructive'
        })
        return
      }
      setSaved(snapshot(title, content))
      toast({ title: 'Risk assessment saved' })
    } catch {
      toast({
        title: 'Could not save',
        description: 'Check your connection and try again.',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className='space-y-6 pb-24'>
      <section className='space-y-4 rounded-lg border border-border bg-card p-4'>
        <div className='space-y-1'>
          <Label htmlFor='ra-title'>Title</Label>
          <Input
            id='ra-title'
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          <TextField
            id='ra-company'
            label='Company name'
            value={content.companyName ?? ''}
            onChange={(v) => header({ companyName: v })}
          />
          <TextField
            id='ra-division'
            label='Division'
            value={content.division ?? ''}
            onChange={(v) => header({ division: v })}
          />
          <TextField
            id='ra-location'
            label='Location'
            value={content.location ?? ''}
            onChange={(v) => header({ location: v })}
          />
          <TextField
            id='ra-activity'
            label='Activity / task'
            value={content.processOrActivity}
            onChange={(v) => header({ processOrActivity: v })}
          />
          <TextField
            id='ra-reference'
            label='Reference Number'
            value={content.reference ?? ''}
            onChange={(v) => header({ reference: v })}
          />
          <div className='space-y-1'>
            <Label htmlFor='ra-review'>Maximum review period (months)</Label>
            <Input
              id='ra-review'
              type='number'
              min={1}
              max={120}
              value={content.reviewPeriodMonths ?? ''}
              aria-invalid={!reviewPeriodValid}
              onChange={(e) =>
                header({
                  reviewPeriodMonths:
                    e.target.value === '' ? null : Number(e.target.value)
                })
              }
            />
            {!reviewPeriodValid && (
              <p className='text-xs text-destructive'>
                Enter a whole number of months from 1 to 120.
              </p>
            )}
          </div>
        </div>
        <div className='space-y-1'>
          <Label htmlFor='ra-notes'>Notes</Label>
          <Textarea
            id='ra-notes'
            value={content.notes ?? ''}
            onChange={(e) => header({ notes: e.target.value })}
          />
        </div>
      </section>

      <section className='space-y-3'>
        <h2 className='text-sm font-medium'>Notices</h2>
        {content.notices.map((notice, index) => (
          <div key={index} className='flex items-start gap-2'>
            <Textarea
              aria-label={`Notice ${index + 1}`}
              value={notice}
              onChange={(e) => edit(setNotice(content, index, e.target.value))}
            />
            <Button
              type='button'
              variant='ghost'
              size='icon'
              aria-label={`Remove notice ${index + 1}`}
              onClick={() => edit(removeNotice(content, index))}
            >
              <Trash2 className='h-4 w-4' />
            </Button>
          </div>
        ))}
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={() => edit(addNotice(content))}
        >
          <Plus className='h-4 w-4' /> Add notice
        </Button>
      </section>

      <section className='space-y-4'>
        <h2 className='text-sm font-medium'>Hazards</h2>
        {content.hazards.map((hazard, index) => (
          <article
            key={hazard.id}
            className='space-y-4 rounded-lg border border-border bg-card p-4'
          >
            <div className='flex items-center justify-between'>
              <h3 className='text-sm font-semibold'>Hazard {index + 1}</h3>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                onClick={() => edit(removeHazard(content, hazard.id))}
              >
                <Trash2 className='h-4 w-4' /> Remove
              </Button>
            </div>
            <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
              <TextAreaField
                id={`hazard-${hazard.id}-hazard`}
                label='Hazard and how harm can occur'
                value={hazard.hazard}
                onChange={(v) =>
                  edit(updateHazard(content, hazard.id, { hazard: v }))
                }
              />
              <TextAreaField
                id={`hazard-${hazard.id}-people`}
                label='Those at risk'
                value={hazard.personsAtRisk}
                onChange={(v) =>
                  edit(updateHazard(content, hazard.id, { personsAtRisk: v }))
                }
              />
              <TextAreaField
                id={`hazard-${hazard.id}-controls`}
                label='Risk control measures'
                value={hazard.existingControls}
                onChange={(v) =>
                  edit(
                    updateHazard(content, hazard.id, { existingControls: v })
                  )
                }
              />
              <TextAreaField
                id={`hazard-${hazard.id}-further`}
                label='Further actions to control (optional)'
                value={hazard.furtherActions}
                onChange={(v) =>
                  edit(updateHazard(content, hazard.id, { furtherActions: v }))
                }
              />
            </div>
            <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
              {(['initialRating', 'residualRating'] as const).map((field) => (
                <RatingPicker
                  key={field}
                  id={`hazard-${hazard.id}-${field}`}
                  label={
                    field === 'initialRating'
                      ? 'Initial rating'
                      : 'Residual rating'
                  }
                  rating={hazard[field]}
                  pending={picks[pickKey(hazard.id, field)]}
                  onChoose={(part, value) => choose(hazard, field, part, value)}
                  onClear={() => clear(hazard, field)}
                />
              ))}
            </div>
          </article>
        ))}
        <Button
          type='button'
          variant='outline'
          onClick={() => edit(addHazard(content, crypto.randomUUID()))}
        >
          <Plus className='h-4 w-4' /> Add hazard
        </Button>
      </section>

      <div className='fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background/95 px-4 py-3 backdrop-blur'>
        <div className='mx-auto flex max-w-5xl items-center justify-between gap-4'>
          <p className='text-sm text-muted-foreground' aria-live='polite'>
            {isDirty ? 'Unsaved changes' : 'All changes saved'}
          </p>
          <Button
            type='button'
            onClick={save}
            disabled={!isDirty || !reviewPeriodValid || saving}
          >
            <Save className='h-4 w-4' /> {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function TextField({
  id,
  label,
  value,
  onChange
}: {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
}) {
  return (
    <div className='space-y-1'>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function TextAreaField({
  id,
  label,
  value,
  onChange
}: {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
}) {
  return (
    <div className='space-y-1'>
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

const LIKELIHOOD_LABELS = DEFAULT_RISK_MATRIX.likelihood
const SEVERITY_LABELS = DEFAULT_RISK_MATRIX.severity

function RatingPicker({
  id,
  label,
  rating,
  pending,
  onChoose,
  onClear
}: {
  readonly id: string
  readonly label: string
  readonly rating: RiskRating | null | undefined
  readonly pending: Partial<RiskRating> | undefined
  readonly onChoose: (part: keyof RiskRating, value: RiskScaleValue) => void
  readonly onClear: () => void
}) {
  // A half-picked rating shows what was chosen so far
  const shown: Partial<RiskRating> = rating ?? pending ?? {}
  const display = ratingDisplay(rating)

  return (
    <fieldset className='space-y-3 rounded-md border border-border p-3'>
      <legend className='px-1 text-xs font-medium text-muted-foreground'>
        {label}
      </legend>
      <div className='grid grid-cols-2 gap-3'>
        <RatingSelect
          id={`${id}-likelihood`}
          label='Likelihood'
          value={shown.likelihood}
          options={LIKELIHOOD_LABELS}
          onChange={(v) => onChoose('likelihood', v)}
        />
        <RatingSelect
          id={`${id}-severity`}
          label='Severity'
          value={shown.severity}
          options={SEVERITY_LABELS}
          onChange={(v) => onChoose('severity', v)}
        />
      </div>
      <div className='flex items-center justify-between gap-2'>
        {display.kind === 'rated' ? (
          <span
            className={`rounded px-2 py-1 text-sm font-medium ${BAND_CLASSES[display.band.id]}`}
          >
            Total risk {display.score} · {display.band.label}
          </span>
        ) : (
          <span className='text-sm text-muted-foreground'>
            {pending ? 'Choose both values to rate' : 'Unrated'}
          </span>
        )}
        {rating && (
          <Button type='button' variant='ghost' size='sm' onClick={onClear}>
            Clear rating
          </Button>
        )}
      </div>
    </fieldset>
  )
}

function RatingSelect({
  id,
  label,
  value,
  options,
  onChange
}: {
  readonly id: string
  readonly label: string
  readonly value: RiskScaleValue | undefined
  readonly options: { value: RiskScaleValue; label: string }[]
  readonly onChange: (value: RiskScaleValue) => void
}) {
  return (
    <div className='space-y-1'>
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value ?? ''}
        onChange={(e) => onChange(Number(e.target.value) as RiskScaleValue)}
        className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
      >
        <option value=''>Choose…</option>
        {SCALE.map((n) => {
          const option = options.find((o) => o.value === n)
          return (
            <option key={n} value={n}>
              {n} · {option?.label}
            </option>
          )
        })}
      </select>
    </div>
  )
}

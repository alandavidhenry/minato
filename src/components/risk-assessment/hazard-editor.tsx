'use client'

// One hazard in the editor: its text and both ratings on the 5×5 matrix
import { Trash2 } from 'lucide-react'
import { useState } from 'react'

import { BAND_CLASSES } from '@/components/risk-assessment/risk-assessment-view'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { type RatingField, pickRatingValue } from '@/lib/risk-assessment-edit'
import { ratingDisplay } from '@/lib/risk-assessment-view'
import { DEFAULT_RISK_MATRIX } from '@/lib/risk-matrix'
import type {
  RiskHazard,
  RiskRating,
  RiskScaleValue
} from '@/types/risk-assessment'

const SCALE: RiskScaleValue[] = [1, 2, 3, 4, 5]

/** Half-picked ratings by field */
type Picks = Partial<Record<RatingField, Partial<RiskRating>>>

interface HazardEditorProps {
  readonly hazard: RiskHazard
  readonly number: number
  readonly onChange: (patch: Partial<Omit<RiskHazard, 'id'>>) => void
  readonly onRemove: () => void
}

export function HazardEditor({
  hazard,
  number,
  onChange,
  onRemove
}: HazardEditorProps) {
  const [picks, setPicks] = useState<Picks>({})

  // Picks one value of a rating. The rating is saved only when both are known.
  function choose(
    field: RatingField,
    part: keyof RiskRating,
    value: RiskScaleValue
  ) {
    const base = hazard[field] ?? picks[field] ?? {}
    const result = pickRatingValue(base, part, value)

    setPicks((current) => ({
      ...current,
      [field]: result.complete ? undefined : result.picked
    }))
    if (result.complete) onChange({ [field]: result.complete })
  }

  function clear(field: RatingField) {
    setPicks((current) => ({ ...current, [field]: undefined }))
    onChange({ [field]: null })
  }

  return (
    <article className='space-y-4 rounded-lg border border-border bg-card p-4'>
      <div className='flex items-center justify-between'>
        <h3 className='text-sm font-semibold'>Hazard {number}</h3>
        <Button
          type='button'
          variant='ghost'
          size='sm'
          aria-label={`Remove hazard ${number}`}
          onClick={onRemove}
        >
          <Trash2 className='h-4 w-4' /> Remove
        </Button>
      </div>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
        <TextAreaField
          id={`hazard-${hazard.id}-hazard`}
          label='Hazard and how harm can occur'
          value={hazard.hazard}
          onChange={(v) => onChange({ hazard: v })}
        />
        <TextAreaField
          id={`hazard-${hazard.id}-people`}
          label='Those at risk'
          value={hazard.personsAtRisk}
          onChange={(v) => onChange({ personsAtRisk: v })}
        />
        <TextAreaField
          id={`hazard-${hazard.id}-controls`}
          label='Risk control measures'
          value={hazard.existingControls}
          onChange={(v) => onChange({ existingControls: v })}
        />
        <TextAreaField
          id={`hazard-${hazard.id}-further`}
          label='Further actions to control (optional)'
          value={hazard.furtherActions}
          onChange={(v) => onChange({ furtherActions: v })}
        />
      </div>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
        {(['initialRating', 'residualRating'] as const).map((field) => (
          <RatingPicker
            key={field}
            id={`hazard-${hazard.id}-${field}`}
            label={
              field === 'initialRating' ? 'Initial rating' : 'Residual rating'
            }
            rating={hazard[field]}
            pending={picks[field]}
            onChoose={(part, value) => choose(field, part, value)}
            onClear={() => clear(field)}
          />
        ))}
      </div>
    </article>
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

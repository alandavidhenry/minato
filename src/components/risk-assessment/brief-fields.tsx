'use client'

// The questions AI drafting starts from
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { BRIEF_LIMITS, type DraftBrief } from '@/lib/risk-assessment-brief'

export const EMPTY_BRIEF: DraftBrief = {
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

export function BriefFields({
  brief,
  disabled,
  onChange
}: {
  readonly brief: DraftBrief
  readonly disabled: boolean
  readonly onChange: (key: keyof DraftBrief, value: string) => void
}) {
  return (
    <fieldset disabled={disabled} className='space-y-4'>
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
  )
}

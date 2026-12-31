'use client'

// Editor for a company's own risk assessment (plan 1.5). Controlled: the page
// holds the text and saves it. Field ids are link targets for "what is missing".
import { Plus, Save, Trash2 } from 'lucide-react'

import { HazardEditor } from '@/components/risk-assessment/hazard-editor'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { isValidReviewPeriod } from '@/lib/review-dates'
import {
  type HeaderPatch,
  addHazard,
  addNotice,
  removeHazard,
  removeNotice,
  setNotice,
  updateHazard,
  updateHeader
} from '@/lib/risk-assessment-edit'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

import type { ReactNode } from 'react'

interface RiskAssessmentEditorProps {
  readonly title: string
  readonly content: RiskAssessmentContent
  readonly onTitleChange: (title: string) => void
  readonly onContentChange: (content: RiskAssessmentContent) => void
  readonly isDirty: boolean
  readonly saving: boolean
  readonly onSave: () => void
  /** More sections, above the save bar */
  readonly children?: ReactNode
  /** More buttons in the save bar */
  readonly barActions?: ReactNode
}

export function RiskAssessmentEditor({
  title,
  content,
  onTitleChange,
  onContentChange: edit,
  isDirty,
  saving,
  onSave,
  children,
  barActions
}: RiskAssessmentEditorProps) {
  const reviewPeriodValid =
    content.reviewPeriodMonths == null ||
    isValidReviewPeriod(content.reviewPeriodMonths)

  function header(patch: HeaderPatch) {
    edit(updateHeader(content, patch))
  }

  return (
    <div className='space-y-6 pb-24'>
      <section className='space-y-4 rounded-lg border border-border bg-card p-4'>
        <div className='space-y-1'>
          <Label htmlFor='ra-title'>Title</Label>
          <Input
            id='ra-title'
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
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
          <HazardEditor
            key={hazard.id}
            hazard={hazard}
            number={index + 1}
            onChange={(patch) => edit(updateHazard(content, hazard.id, patch))}
            onRemove={() => edit(removeHazard(content, hazard.id))}
          />
        ))}
        <Button
          id='ra-add-hazard'
          type='button'
          variant='outline'
          onClick={() => edit(addHazard(content, crypto.randomUUID()))}
        >
          <Plus className='h-4 w-4' /> Add hazard
        </Button>
      </section>

      {children}

      <div className='fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background/95 px-4 py-3 backdrop-blur'>
        <div className='mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2'>
          <p className='text-sm text-muted-foreground' aria-live='polite'>
            {isDirty ? 'Unsaved changes' : 'All changes saved'}
          </p>
          <div className='flex flex-wrap items-center gap-2'>
            {barActions}
            <Button
              type='button'
              onClick={onSave}
              disabled={!isDirty || !reviewPeriodValid || saving}
            >
              <Save className='h-4 w-4' /> {saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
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

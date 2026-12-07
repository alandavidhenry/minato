'use client'

import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

export interface TemplateReviewerOption {
  id: string
  displayName: string
}

interface TemplateReviewerSelectProps {
  readonly endpoint: string
  readonly value: string[]
  readonly onChange: (reviewerIds: string[]) => void
  readonly disabled?: boolean
  readonly id?: string
}

// Multi-select of the reviewers set in Settings. Any one selected reviewer can
// approve, so the selection is a set of options rather than a single choice.
export function TemplateReviewerSelect({
  endpoint,
  value,
  onChange,
  disabled = false,
  id = 'template-reviewers'
}: TemplateReviewerSelectProps) {
  const [reviewers, setReviewers] = useState<TemplateReviewerOption[] | null>(
    null
  )

  useEffect(() => {
    let cancelled = false
    fetch(endpoint)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((data: { reviewers: TemplateReviewerOption[] }) => {
        if (!cancelled) setReviewers(data.reviewers)
      })
      .catch(() => {
        if (!cancelled) setReviewers([])
      })
    return () => {
      cancelled = true
    }
  }, [endpoint])

  if (reviewers === null) {
    return <p className='text-sm text-muted-foreground'>Loading reviewers…</p>
  }

  if (reviewers.length === 0) {
    return (
      <p className='text-sm text-destructive'>
        No reviewers are set up yet. Add them under Settings → Reviewers before
        creating or changing a template.
      </p>
    )
  }

  const selected = reviewers.filter((r) => value.includes(r.id))
  const label =
    selected.length === 0
      ? 'Select reviewers'
      : selected.map((r) => r.displayName).join(', ')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          id={id}
          type='button'
          variant='outline'
          className='w-full justify-between font-normal'
          disabled={disabled}
        >
          <span className='truncate'>{label}</span>
          <ChevronDown className='ml-2 h-4 w-4 shrink-0 opacity-50' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='start'
        className='w-[var(--radix-dropdown-menu-trigger-width)]'
      >
        {reviewers.map((reviewer) => (
          <DropdownMenuCheckboxItem
            key={reviewer.id}
            checked={value.includes(reviewer.id)}
            // Keep the menu open so several reviewers can be ticked
            onSelect={(e) => e.preventDefault()}
            onCheckedChange={(checked) =>
              onChange(
                checked
                  ? [...value, reviewer.id]
                  : value.filter((rid) => rid !== reviewer.id)
              )
            }
          >
            {reviewer.displayName}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

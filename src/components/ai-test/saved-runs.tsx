'use client'

// The kept runs. Ticking one shows it, ticking two compares them.
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DataTable } from '@/components/ui/data-table/data-table'
import type { dataTableFeatures } from '@/components/ui/data-table/table-features'
import type { SavedTestRun } from '@/types/ai-test'

import { formatDollars } from './format'
import { modelName } from './model-select'
import { RunComparison } from './run-comparison'

import type { ColumnDef } from '@tanstack/react-table'

const COMPARE_LIMIT = 2

export function toggleSelected(
  selected: readonly string[],
  id: string
): string[] {
  return selected.includes(id)
    ? selected.filter((other) => other !== id)
    : [...selected, id].slice(-COMPARE_LIMIT)
}

function when(run: SavedTestRun): string {
  return new Date(run.createdAt).toLocaleString('en-GB', {
    dateStyle: 'short',
    timeStyle: 'short'
  })
}

function total({ draftCost, reviewCost }: SavedTestRun): number | null {
  return draftCost === null || reviewCost === null
    ? null
    : draftCost + reviewCost
}

interface Props {
  readonly runs: SavedTestRun[]
  /** True while a test is running, so its inputs cannot be replaced */
  readonly disabled: boolean
  readonly onUseInputs: (run: SavedTestRun) => void
  readonly onDelete: (run: SavedTestRun) => void
}

type Column = ColumnDef<typeof dataTableFeatures, SavedTestRun>

export function SavedRuns({ runs, disabled, onUseInputs, onDelete }: Props) {
  const [selected, setSelected] = useState<string[]>([])
  // A deleted run drops out here
  const compared = runs
    .filter((run) => selected.includes(run.id))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  const columns: Column[] = [
    {
      id: 'select',
      header: () => <span className='sr-only'>Compare</span>,
      enableSorting: false,
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Compare the run of ${when(row.original)}`}
          checked={selected.includes(row.original.id)}
          onCheckedChange={() =>
            setSelected((current) => toggleSelected(current, row.original.id))
          }
        />
      )
    },
    {
      accessorKey: 'createdAt',
      header: 'Saved',
      cell: ({ row }) => when(row.original)
    },
    {
      id: 'activity',
      header: 'Activity',
      accessorFn: (run) => run.brief.activity,
      cell: ({ row }) => (
        <p className='line-clamp-2 min-w-40'>{row.original.brief.activity}</p>
      )
    },
    {
      id: 'draftModel',
      header: 'Drafted by',
      accessorFn: (run) => modelName(run.draftModel)
    },
    {
      id: 'reviewModel',
      header: 'Checked by',
      accessorFn: (run) => modelName(run.reviewModel)
    },
    {
      id: 'seconds',
      header: 'Seconds',
      accessorFn: (run) => Math.round((run.draftMs + run.reviewMs) / 1000),
      meta: { align: 'right' }
    },
    {
      id: 'cost',
      header: 'Cost',
      accessorFn: (run) => total(run) ?? -1,
      cell: ({ row }) => formatDollars(total(row.original)),
      meta: { align: 'right' }
    },
    {
      id: 'hazards',
      header: 'Hazards',
      accessorFn: (run) => run.content.hazards.length,
      meta: { align: 'right' }
    },
    {
      id: 'actions',
      header: () => <span className='sr-only'>Actions</span>,
      enableSorting: false,
      cell: ({ row }) => (
        <div className='flex justify-end gap-2'>
          <Button
            variant='outline'
            size='sm'
            disabled={disabled}
            onClick={() => onUseInputs(row.original)}
          >
            Use inputs
          </Button>
          <Button
            variant='ghost'
            size='sm'
            onClick={() => {
              if (window.confirm('Delete this saved run?')) {
                onDelete(row.original)
              }
            }}
          >
            Delete
          </Button>
        </div>
      )
    }
  ]

  return (
    <section className='space-y-4' aria-labelledby='ai-test-saved'>
      <div className='space-y-1'>
        <h2 id='ai-test-saved' className='text-sm font-medium'>
          Saved runs
        </h2>
        <p className='text-sm text-muted-foreground'>
          Tick a run to see it, or two to compare them.
        </p>
      </div>
      <DataTable
        columns={columns}
        data={runs}
        getRowId={(run) => run.id}
        emptyTitle='No saved runs'
        emptyDescription='Run a test, then save it.'
      />
      {compared.length > 0 && <RunComparison runs={compared} />}
    </section>
  )
}

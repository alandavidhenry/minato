'use client'

// Costs and specifications of every model, side by side
import { DataTable } from '@/components/ui/data-table/data-table'
import type { dataTableFeatures } from '@/components/ui/data-table/table-features'
import { AI_MODELS, estimateCost, type AiModelInfo } from '@/lib/ai-models'

import { formatDollars, formatTokens } from './format'

import type { ColumnDef } from '@tanstack/react-table'

export interface Usage {
  draftsPerMonth: number
  users: number
}

interface ModelRow extends AiModelInfo {
  perDraft: number
  perMonth: number
  perUser: number
}

type Column = ColumnDef<typeof dataTableFeatures, ModelRow>

function numberColumn(
  id: keyof ModelRow,
  header: string,
  show: (value: number) => string
): Column {
  return {
    id,
    header,
    // Missing figures sort below every real one
    accessorFn: (row) => (row[id] as number | null) ?? -1,
    cell: ({ row }) => {
      const value = row.original[id] as number | null
      return value === null ? '–' : show(value)
    },
    meta: { align: 'right' }
  }
}

const COLUMNS: Column[] = [
  {
    accessorKey: 'name',
    header: 'Model',
    cell: ({ row }) => (
      <div className='min-w-44'>
        <p className='font-medium'>{row.original.name}</p>
        <p className='text-xs text-muted-foreground'>{row.original.note}</p>
      </div>
    )
  },
  numberColumn('perUser', 'Per user a month', formatDollars),
  numberColumn('perMonth', 'Per company a month', formatDollars),
  numberColumn('perDraft', 'Per draft', formatDollars),
  numberColumn('inputPrice', 'Input / 1M', (value) => `$${value}`),
  numberColumn('outputPrice', 'Output / 1M', (value) => `$${value}`),
  numberColumn('score', 'Score', String),
  numberColumn('right', 'Right %', String),
  numberColumn('wrong', 'Wrong %', String),
  numberColumn('contextTokens', 'Context', formatTokens)
]

export function ModelTable({ usage }: { readonly usage: Usage }) {
  const rows = AI_MODELS.map((model) => {
    const perDraft = estimateCost(model.id, model.id) ?? 0
    const perMonth = perDraft * usage.draftsPerMonth
    return { ...model, perDraft, perMonth, perUser: perMonth / usage.users }
  })
  return <DataTable columns={COLUMNS} data={rows} getRowId={(row) => row.id} />
}

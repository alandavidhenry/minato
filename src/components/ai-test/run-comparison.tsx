// One or two saved runs in full, side by side on a wide screen
import type { SavedTestRun } from '@/types/ai-test'

import { modelName } from './model-select'
import { TestResult } from './test-result'

const INPUTS = [
  ['activity', 'Activity'],
  ['location', 'Location'],
  ['peopleAtRisk', 'Who could be harmed'],
  ['equipment', 'Equipment and substances'],
  ['knownHazards', 'Known hazards and controls']
] as const

function Inputs({ brief }: { readonly brief: SavedTestRun['brief'] }) {
  return (
    <details className='rounded-md border border-border bg-card p-3 text-sm'>
      <summary className='cursor-pointer'>Inputs</summary>
      <dl className='mt-2 space-y-2'>
        {INPUTS.filter(([key]) => brief[key]).map(([key, label]) => (
          <div key={key}>
            <dt className='text-muted-foreground'>{label}</dt>
            <dd className='break-words whitespace-pre-line'>{brief[key]}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

export function RunComparison({
  runs
}: {
  readonly runs: readonly SavedTestRun[]
}) {
  const differentInputs = runs.some((run) =>
    INPUTS.some(([key]) => run.brief[key] !== runs[0].brief[key])
  )
  return (
    <div className='space-y-4'>
      {differentInputs && (
        <p className='text-sm text-destructive'>
          These runs used different inputs, so the models are not being compared
          like for like.
        </p>
      )}
      <div className={runs.length > 1 ? 'grid gap-6 lg:grid-cols-2' : ''}>
        {runs.map((run) => (
          <div key={run.id} className='min-w-0 space-y-4'>
            <TestResult
              run={run}
              heading={`Drafted by ${modelName(run.draftModel)}, checked by ${modelName(run.reviewModel)}`}
              layout={runs.length > 1 ? 'cards' : 'responsive'}
            />
            <Inputs brief={run.brief} />
          </div>
        ))}
      </div>
    </div>
  )
}

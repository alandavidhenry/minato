import { DraftReviewFindings } from '@/components/risk-assessment/draft-review-findings'
import { RiskAssessmentView } from '@/components/risk-assessment/risk-assessment-view'
import { costOf } from '@/lib/ai-models'
import type { GenerationResult } from '@/lib/risk-assessment-generation'

import { formatDollars } from './format'
import { modelName } from './model-select'

export interface TestRun extends GenerationResult {
  draftModel: string
  reviewModel: string
}

interface Use {
  inputTokens: number | null
  outputTokens: number | null
}

function runCost(model: string, use: Use | null): number | null {
  if (!use || use.inputTokens === null || use.outputTokens === null) return null
  return costOf(model, {
    inputTokens: use.inputTokens,
    outputTokens: use.outputTokens
  })
}

function Step({
  label,
  model,
  use,
  ms
}: {
  readonly label: string
  readonly model: string
  readonly use: Use | null
  readonly ms: number
}) {
  return (
    <div>
      <dt className='text-muted-foreground'>{label}</dt>
      <dd>
        {modelName(model)}: {Math.round(ms / 1000)} seconds
        {use &&
          `, ${use.inputTokens ?? '?'} tokens in, ${use.outputTokens ?? '?'} out, ${formatDollars(runCost(model, use))}`}
      </dd>
    </div>
  )
}

export function TestResult({ run }: { readonly run: TestRun }) {
  const draftCost = runCost(run.draftModel, run)
  const reviewCost = runCost(run.reviewModel, run.review)
  return (
    <section className='space-y-4' aria-labelledby='ai-test-result'>
      <h2 id='ai-test-result' className='text-sm font-medium'>
        Result
      </h2>
      <dl className='space-y-2 rounded-md border border-border bg-card p-4 text-sm'>
        <Step label='Draft' model={run.draftModel} use={run} ms={run.draftMs} />
        <Step
          label='Check'
          model={run.reviewModel}
          use={run.review}
          ms={run.reviewMs}
        />
        {draftCost !== null && reviewCost !== null && (
          <div>
            <dt className='text-muted-foreground'>Cost of this run</dt>
            <dd>{formatDollars(draftCost + reviewCost)}</dd>
          </div>
        )}
      </dl>
      <div className='rounded-md border border-border bg-muted p-3 text-sm'>
        {run.review ? (
          <DraftReviewFindings review={run.review} />
        ) : (
          <p className='text-destructive'>{run.reviewError}</p>
        )}
      </div>
      <RiskAssessmentView title={run.title} content={run.content} />
    </section>
  )
}

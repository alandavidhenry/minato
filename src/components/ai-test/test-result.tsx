import { useId, type ReactNode } from 'react'

import { DraftReviewFindings } from '@/components/risk-assessment/draft-review-findings'
import { RiskAssessmentView } from '@/components/risk-assessment/risk-assessment-view'
import { actualCost, findAiModel, type AiModelInfo } from '@/lib/ai-models'
import type { SavedTestRun, TestRun } from '@/types/ai-test'

import { formatDollars } from './format'
import { modelName } from './model-select'

interface Use {
  inputTokens: number | null
  outputTokens: number | null
}

function details({ maker, inputPrice, outputPrice, score }: AiModelInfo) {
  const scored = score === null ? '' : ` Score ${score}.`
  return `${maker}. $${inputPrice} in, $${outputPrice} out per 1M tokens.${scored}`
}

function Step({
  label,
  model,
  info,
  use,
  cost,
  ms
}: {
  readonly label: string
  readonly model: string
  readonly info: AiModelInfo | null | undefined
  readonly use: Use | null
  readonly cost: number | null
  readonly ms: number
}) {
  return (
    <div>
      <dt className='text-muted-foreground'>{label}</dt>
      <dd>
        {info?.name ?? modelName(model)}: {Math.round(ms / 1000)} seconds
        {use &&
          `, ${use.inputTokens ?? '?'} tokens in, ${use.outputTokens ?? '?'} out, ${formatDollars(cost)}`}
      </dd>
      {info && (
        <dd className='text-xs text-muted-foreground'>{details(info)}</dd>
      )}
    </div>
  )
}

/** A saved run shows the prices it was saved with, a new one today's */
function pricing(run: TestRun | SavedTestRun) {
  if ('id' in run) return run
  return {
    draftCost: actualCost(run.draftModel, run),
    reviewCost: actualCost(run.reviewModel, run.review),
    draftModelInfo: findAiModel(run.draftModel),
    reviewModelInfo: findAiModel(run.reviewModel)
  }
}

export function TestResult({
  run,
  heading = 'Result',
  action,
  layout
}: {
  readonly run: TestRun | SavedTestRun
  readonly heading?: string
  readonly action?: ReactNode
  /** 'cards' for a narrow column */
  readonly layout?: 'responsive' | 'cards'
}) {
  const headingId = useId()
  const { draftCost, reviewCost, draftModelInfo, reviewModelInfo } =
    pricing(run)
  return (
    <section className='min-w-0 space-y-4' aria-labelledby={headingId}>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h2 id={headingId} className='text-sm font-medium'>
          {heading}
        </h2>
        {action}
      </div>
      <dl className='space-y-2 rounded-md border border-border bg-card p-4 text-sm'>
        <Step
          label='Draft'
          model={run.draftModel}
          info={draftModelInfo}
          use={run}
          cost={draftCost}
          ms={run.draftMs}
        />
        <Step
          label='Check'
          model={run.reviewModel}
          info={reviewModelInfo}
          use={run.review}
          cost={reviewCost}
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
      <RiskAssessmentView
        title={run.title}
        content={run.content}
        layout={layout}
      />
    </section>
  )
}

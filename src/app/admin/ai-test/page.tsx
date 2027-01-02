'use client'

// Owner admins try models for drafting and checking risk assessments, and
// compare what they cost. A run is kept only when they save it.
import { useEffect, useState, type FormEvent } from 'react'

import { formatDollars } from '@/components/ai-test/format'
import { ModelSelect } from '@/components/ai-test/model-select'
import { ModelTable } from '@/components/ai-test/model-table'
import { SavedRuns } from '@/components/ai-test/saved-runs'
import { TestResult } from '@/components/ai-test/test-result'
import { PageHeader } from '@/components/page-header'
import {
  BriefFields,
  EMPTY_BRIEF
} from '@/components/risk-assessment/brief-fields'
import { useUnsavedWarning } from '@/components/risk-assessment/use-unsaved-warning'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  CHECKED_ON,
  estimateCost,
  TYPICAL_DRAFT,
  TYPICAL_REVIEW
} from '@/lib/ai-models'
import type { SavedTestRun, TestRun } from '@/types/ai-test'

const API = '/api/admin/ai-test'
const RUNS_API = `${API}/runs`
const DEFAULT_MODEL = 'gpt-6.1-terra'
// The full plan's monthly allowance of drafts, in entitlements.ts
const DEFAULT_DRAFTS = 50
const DEFAULT_USERS = 10

/** A whole number of at least 1, whatever is typed */
function atLeastOne(value: string): number {
  return Math.max(1, Math.floor(Number(value)) || 1)
}

export default function AiTestPage() {
  const [available, setAvailable] = useState<string[] | null>(null)
  const [draftModel, setDraftModel] = useState(DEFAULT_MODEL)
  const [reviewModel, setReviewModel] = useState(DEFAULT_MODEL)
  const [drafts, setDrafts] = useState(String(DEFAULT_DRAFTS))
  const [users, setUsers] = useState(String(DEFAULT_USERS))
  const [brief, setBrief] = useState(EMPTY_BRIEF)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [run, setRun] = useState<TestRun | null>(null)
  const [saveState, setSaveState] = useState<'unsaved' | 'saving' | 'saved'>(
    'unsaved'
  )
  const [savedRuns, setSavedRuns] = useState<SavedTestRun[]>([])
  const [savedError, setSavedError] = useState<string | null>(null)

  useUnsavedWarning(running)

  useEffect(() => {
    fetch(API)
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load models')
        const { models } = (await res.json()) as { models: string[] }
        setAvailable(models)
        if (models.length > 0 && !models.includes(DEFAULT_MODEL)) {
          setDraftModel(models[0])
          setReviewModel(models[0])
        }
      })
      .catch(() => {
        setAvailable([])
        setError('Could not load the models. Refresh the page to try again.')
      })
  }, [])

  useEffect(() => {
    fetch(RUNS_API)
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load saved runs')
        const { runs } = (await res.json()) as { runs: SavedTestRun[] }
        setSavedRuns(runs)
      })
      .catch(() =>
        setSavedError(
          'Could not load the saved runs. Refresh the page to try again.'
        )
      )
  }, [])

  async function save() {
    setSaveState('saving')
    setSavedError(null)
    try {
      const res = await fetch(RUNS_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ run })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'Failed to save the run')
      setSavedRuns((current) => [body.run, ...current])
      setSaveState('saved')
    } catch (err) {
      setSavedError(
        err instanceof Error ? err.message : 'Failed to save the run'
      )
      setSaveState('unsaved')
    }
  }

  async function remove({ id }: SavedTestRun) {
    setSavedError(null)
    const res = await fetch(`${RUNS_API}/${id}`, { method: 'DELETE' }).catch(
      () => null
    )
    // Already gone counts as deleted
    if (res?.ok || res?.status === 404) {
      setSavedRuns((current) => current.filter((other) => other.id !== id))
    } else {
      setSavedError('Failed to delete the run')
    }
  }

  function fillForm(saved: SavedTestRun) {
    setBrief(saved.brief)
    setDraftModel(saved.draftModel)
    setReviewModel(saved.reviewModel)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const canRun =
    available !== null &&
    available.includes(draftModel) &&
    available.includes(reviewModel)
  const usage = { draftsPerMonth: atLeastOne(drafts), users: atLeastOne(users) }
  const perDraft = estimateCost(draftModel, reviewModel)
  const perMonth = perDraft === null ? null : perDraft * usage.draftsPerMonth

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!brief.activity.trim()) {
      setError('Describe the activity to assess.')
      return
    }
    setError(null)
    setRun(null)
    setSaveState('unsaved')
    setRunning(true)
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief, draftModel, reviewModel })
      })
      // A gateway timeout returns a page, not JSON
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'The test failed.')
      setRun({ ...body, brief, draftModel, reviewModel })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The test failed.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className='space-y-8'>
      <PageHeader
        title='AI test'
        description='Draft a risk assessment with any two models, and save the runs to compare.'
      />

      <form noValidate onSubmit={submit} className='max-w-2xl space-y-4'>
        <div className='grid gap-4 sm:grid-cols-2'>
          <ModelSelect
            id='ai-test-draft'
            label='Model that drafts'
            value={draftModel}
            available={available ?? []}
            disabled={running || available === null}
            onChange={setDraftModel}
          />
          <ModelSelect
            id='ai-test-review'
            label='Model that checks'
            value={reviewModel}
            available={available ?? []}
            disabled={running || available === null}
            onChange={setReviewModel}
          />
        </div>
        <BriefFields
          brief={brief}
          disabled={running}
          onChange={(key, value) =>
            setBrief((current) => ({ ...current, [key]: value }))
          }
        />
        {error && (
          <p
            role='alert'
            className='text-sm break-words whitespace-pre-line text-destructive'
          >
            {error}
          </p>
        )}
        <div className='flex flex-wrap items-center gap-3'>
          <Button type='submit' disabled={running || !canRun}>
            {running ? 'Running…' : 'Run test'}
          </Button>
          {available !== null && !canRun && (
            <p className='text-sm text-muted-foreground'>
              Deploy both models in Azure AI Foundry, then add them to
              AI_FOUNDRY_TEST_MODELS.
            </p>
          )}
        </div>
        <p aria-live='polite' className='text-sm'>
          {running &&
            'Drafting, then checking. This can take a few minutes. Stay on this page.'}
        </p>
      </form>

      {savedError && (
        <p role='alert' className='text-sm text-destructive'>
          {savedError}
        </p>
      )}

      {run && (
        <TestResult
          run={run}
          action={
            <Button
              variant='outline'
              onClick={save}
              disabled={saveState !== 'unsaved'}
            >
              {saveState === 'saving'
                ? 'Saving…'
                : saveState === 'saved'
                  ? 'Saved'
                  : 'Save this run'}
            </Button>
          }
        />
      )}

      <SavedRuns
        runs={savedRuns}
        disabled={running}
        onUseInputs={fillForm}
        onDelete={remove}
      />

      <section className='space-y-4' aria-labelledby='ai-test-costs'>
        <h2 id='ai-test-costs' className='text-sm font-medium'>
          Costs
        </h2>
        <div className='grid max-w-2xl gap-4 sm:grid-cols-2'>
          <div className='space-y-1.5'>
            <Label htmlFor='ai-test-drafts'>Drafts per company a month</Label>
            <Input
              id='ai-test-drafts'
              type='number'
              min={1}
              value={drafts}
              onChange={(event) => setDrafts(event.target.value)}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='ai-test-users'>Users per company</Label>
            <Input
              id='ai-test-users'
              type='number'
              min={1}
              value={users}
              onChange={(event) => setUsers(event.target.value)}
            />
          </div>
        </div>
        <dl className='grid max-w-2xl grid-cols-1 gap-4 rounded-md border border-border bg-card p-4 text-sm sm:grid-cols-3'>
          {(
            [
              [
                'Per user a month',
                perMonth === null ? null : perMonth / usage.users
              ],
              ['Per company a month', perMonth],
              ['Per draft', perDraft]
            ] as const
          ).map(([label, amount]) => (
            <div key={label}>
              <dt className='text-muted-foreground'>{label}</dt>
              <dd className='text-xl font-medium tabular-nums'>
                {formatDollars(amount)}
              </dd>
            </div>
          ))}
        </dl>
        <p className='text-sm text-muted-foreground'>
          These figures are for the two models chosen above. In the table, each
          model does both jobs.
        </p>
        <ModelTable usage={usage} />
        <div className='max-w-3xl space-y-1 text-xs text-muted-foreground'>
          <p>
            US dollars, without VAT. Prices and scores were checked on{' '}
            {new Date(CHECKED_ON).toLocaleDateString('en-GB')}. Estimates allow{' '}
            {TYPICAL_DRAFT.inputTokens.toLocaleString('en-GB')} tokens in and{' '}
            {TYPICAL_DRAFT.outputTokens.toLocaleString('en-GB')} out for a
            draft, then {TYPICAL_REVIEW.inputTokens.toLocaleString('en-GB')} in
            and {TYPICAL_REVIEW.outputTokens.toLocaleString('en-GB')} out for
            the check. Models that think for longer cost more.
          </p>
          <p>
            Score is the Artificial Analysis Intelligence Index v5.1.1. Right
            and wrong are factual questions from its Omniscience test: the rest
            went unanswered. All were measured at each model&apos;s highest
            effort, so expect less here.
          </p>
        </div>
      </section>
    </div>
  )
}

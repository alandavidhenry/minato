import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { AI_MODELS, findAiModel } from '@/lib/ai-models'
import type { SavedTestRun, TestRun } from '@/types/ai-test'

import { formatDollars, formatTokens } from '../format'
import { ModelTable } from '../model-table'
import { RunComparison } from '../run-comparison'
import { SavedRuns, toggleSelected } from '../saved-runs'
import { TestResult } from '../test-result'

describe('formatting', () => {
  it.each([
    [0, '$0.00'],
    [0.0044, '$0.0044'],
    [2.2, '$2.20'],
    [1200, '$1,200.00'],
    [null, '–']
  ])('shows %s dollars as %s', (amount, text) => {
    expect(formatDollars(amount)).toBe(text)
  })

  it('shortens token counts', () => {
    expect(formatTokens(1_050_000)).toBe('1.05M')
    expect(formatTokens(200_000)).toBe('200K')
  })
})

describe('ModelTable', () => {
  const html = renderToStaticMarkup(
    <ModelTable usage={{ draftsPerMonth: 50, users: 10 }} />
  )

  it('compares every model', () => {
    for (const { name } of AI_MODELS) expect(html).toContain(name)
  })

  it('works out a month for a company and for one user', () => {
    // GPT-6.1 Terra: $0.044 a draft
    expect(html).toContain('$0.0440')
    expect(html).toContain('$2.20')
    expect(html).toContain('$0.22')
  })
})

const RUN = {
  brief: {
    activity: 'Welding a gate',
    location: '',
    peopleAtRisk: '',
    equipment: '',
    knownHazards: ''
  },
  title: 'Welding',
  content: { processOrActivity: 'Welding', notices: [], hazards: [] },
  sourceIds: [],
  model: 'x',
  inputTokens: 1_000_000,
  outputTokens: 0,
  review: {
    addedHazards: ['Fire'],
    concerns: [],
    model: 'y',
    inputTokens: 0,
    outputTokens: 1_000_000
  },
  reviewError: null,
  draftMs: 12_000,
  reviewMs: 3000,
  draftModel: 'gpt-6.1-terra',
  reviewModel: 'gpt-6-luna'
} satisfies TestRun

const SAVED = {
  ...RUN,
  id: 'r1',
  createdAt: '2027-01-02T10:00:00.000Z',
  // Not today's prices, to show the saved ones are used
  draftCost: 3,
  reviewCost: 4,
  draftModelInfo: { ...findAiModel('gpt-6.1-terra')!, inputPrice: 9 },
  reviewModelInfo: null
} satisfies SavedTestRun

describe('TestResult', () => {
  it('prices each step at its own rate', () => {
    const html = renderToStaticMarkup(<TestResult run={RUN} />)
    expect(html).toContain('GPT-6.1 Terra: 12 seconds')
    expect(html).toContain('$1.50')
    expect(html).toContain('<li>Fire</li>')
  })

  it('shows why the check failed', () => {
    const html = renderToStaticMarkup(
      <TestResult run={{ ...RUN, review: null, reviewError: 'Too slow' }} />
    )
    expect(html).toContain('Too slow')
  })
})

describe('SavedRuns', () => {
  const props = { disabled: false, onUseInputs: () => {}, onDelete: () => {} }

  it('lists each run with its models, cost and hazards', () => {
    const html = renderToStaticMarkup(<SavedRuns runs={[SAVED]} {...props} />)
    expect(html).toContain('Welding a gate')
    expect(html).toContain('GPT-6.1 Terra')
    expect(html).toContain('$7.00')
    expect(html).toContain('Use inputs')
  })

  it('says when there are none', () => {
    const html = renderToStaticMarkup(<SavedRuns runs={[]} {...props} />)
    expect(html).toContain('No saved runs')
  })

  it('compares at most two, dropping the first ticked', () => {
    expect(toggleSelected([], 'a')).toEqual(['a'])
    expect(toggleSelected(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleSelected(['a', 'b'], 'c')).toEqual(['b', 'c'])
    expect(toggleSelected(['a', 'b'], 'a')).toEqual(['b'])
  })
})

describe('RunComparison', () => {
  const other = { ...SAVED, id: 'r2', reviewModel: 'local' }

  it('shows each run with the costs and prices it was saved with', () => {
    const html = renderToStaticMarkup(<RunComparison runs={[SAVED, other]} />)
    expect(html).toContain('$7.00')
    expect(html).toContain('$9 in')
    expect(html).toContain('Local model (Ollama)')
    expect(html).not.toContain('different inputs')
  })

  it('warns when the inputs differ', () => {
    const changed = {
      ...other,
      brief: { ...other.brief, location: 'Yard' }
    }
    const html = renderToStaticMarkup(<RunComparison runs={[SAVED, changed]} />)
    expect(html).toContain('different inputs')
  })
})

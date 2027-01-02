import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { AI_MODELS } from '@/lib/ai-models'

import { formatDollars, formatTokens } from '../format'
import { ModelTable } from '../model-table'
import { TestResult, type TestRun } from '../test-result'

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

describe('TestResult', () => {
  const RUN = {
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

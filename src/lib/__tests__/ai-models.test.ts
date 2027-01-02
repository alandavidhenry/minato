import { describe, expect, it } from 'vitest'

import { AI_MODELS, costOf, estimateCost, LOCAL_MODEL } from '../ai-models'

describe('AI model costs', () => {
  it('prices input and output separately', () => {
    expect(
      costOf('claude-sonnet-5-6', {
        inputTokens: 1_000_000,
        outputTokens: 500_000
      })
    ).toBe(7)
  })

  it('adds the draft and its check', () => {
    expect(estimateCost('gpt-6.1-terra', 'gpt-6.1-terra')).toBeCloseTo(0.044)
    expect(estimateCost('gpt-6.1-terra', 'gpt-6-luna')).toBeCloseTo(0.0323)
  })

  it('makes the local model free and an unknown one unpriced', () => {
    expect(estimateCost(LOCAL_MODEL, LOCAL_MODEL)).toBe(0)
    expect(estimateCost(LOCAL_MODEL, 'mystery')).toBeNull()
  })

  it('lists each model once', () => {
    const ids = AI_MODELS.map((model) => model.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

// The models an owner admin can compare on the AI test page. Plain data, safe
// in client code. Prices and scores are typed in by hand: update CHECKED_ON
// with them. Each id is also the name its Foundry deployment must have.

/** The local Ollama model, for development */
export const LOCAL_MODEL = 'local'

/** When the prices and scores below were last looked up */
export const CHECKED_ON = '2027-01-01'

export interface AiModelInfo {
  id: string
  name: string
  maker: string
  /** US dollars per million tokens, Azure Global deployment */
  inputPrice: number
  outputPrice: number
  /** Artificial Analysis Intelligence Index v5.1.1, at the highest effort */
  score: number | null
  /** Factual questions out of 100 (AA-Omniscience v1.1) */
  right: number | null
  wrong: number | null
  contextTokens: number
  /** Anything a person should know before choosing it */
  note: string
}

const MILLION = 1_000_000

export const AI_MODELS: readonly AiModelInfo[] = [
  {
    id: 'claude-sonnet-5-6',
    name: 'Claude Sonnet 5.6',
    maker: 'Anthropic',
    inputPrice: 2,
    outputPrice: 10,
    score: 59.3,
    right: 71.6,
    wrong: 10,
    contextTokens: MILLION,
    note: 'No EU-only hosting.'
  },
  {
    id: 'gpt-6.1-terra',
    name: 'GPT-6.1 Terra',
    maker: 'OpenAI',
    inputPrice: 1,
    outputPrice: 5,
    score: 47.1,
    right: 47.6,
    wrong: 18,
    contextTokens: 1_050_000,
    note: 'Retires October 2027.'
  },
  {
    id: 'DeepSeek-V4.1-Flash-1017',
    name: 'DeepSeek V4.1 Flash (1017)',
    maker: 'DeepSeek',
    inputPrice: 0.3,
    outputPrice: 1.2,
    score: null,
    right: null,
    wrong: null,
    contextTokens: MILLION,
    note: 'Preview. Retires March 2027. Only a later build has been scored (39.6).'
  },
  {
    id: 'muse-ember-1.1',
    name: 'Muse Ember 1.1',
    maker: 'Meta',
    inputPrice: 0.07,
    outputPrice: 0.35,
    score: 37.4,
    right: 21.1,
    wrong: 14,
    contextTokens: 1_048_576,
    note: 'Preview. Price is from third parties. Right and wrong are for version 1.0.'
  },
  {
    id: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    maker: 'Anthropic',
    inputPrice: 0.1,
    outputPrice: 0.5,
    score: 34.1,
    right: 34.7,
    wrong: 22,
    contextTokens: MILLION,
    note: 'Scores 22 at the default effort, which this page uses. No EU-only hosting.'
  },
  {
    id: 'FW-GLM-5.3-Flash',
    name: 'GLM 5.3 Flash (Fireworks)',
    maker: 'Z.ai',
    inputPrice: 0.188,
    outputPrice: 0.625,
    score: 25.9,
    right: 28.2,
    wrong: 27,
    contextTokens: MILLION,
    note: ''
  },
  {
    id: 'gpt-6-luna',
    name: 'GPT-6 Luna',
    maker: 'OpenAI',
    inputPrice: 0.1,
    outputPrice: 0.5,
    score: 24.4,
    right: 39.6,
    wrong: 48,
    contextTokens: 1_050_000,
    note: 'Wrong more often than right.'
  },
  {
    id: 'DeepSeek-V4-Flash',
    name: 'DeepSeek V4 Flash',
    maker: 'DeepSeek',
    inputPrice: 0.19,
    outputPrice: 0.51,
    score: null,
    right: null,
    wrong: null,
    contextTokens: MILLION,
    note: 'Replaced by V4.1. Retires February 2028. No current score.'
  }
]

export function findAiModel(id: string): AiModelInfo | undefined {
  return AI_MODELS.find((model) => model.id === id)
}

export interface TokenUse {
  inputTokens: number
  outputTokens: number
}

/** A typical risk assessment, for estimates */
export const TYPICAL_DRAFT: TokenUse = {
  inputTokens: 6000,
  outputTokens: 5000
}
export const TYPICAL_REVIEW: TokenUse = {
  inputTokens: 3000,
  outputTokens: 2000
}

/** US dollars. The local model is free; an unknown one has no price. */
export function costOf(modelId: string, use: TokenUse): number | null {
  if (modelId === LOCAL_MODEL) return 0
  const model = findAiModel(modelId)
  if (!model) return null
  return (
    (use.inputTokens * model.inputPrice +
      use.outputTokens * model.outputPrice) /
    MILLION
  )
}

/** What a run cost. Null when the tokens or the model's price are unknown. */
export function actualCost(
  modelId: string,
  use: { inputTokens: number | null; outputTokens: number | null } | null
): number | null {
  if (!use || use.inputTokens === null || use.outputTokens === null) return null
  return costOf(modelId, {
    inputTokens: use.inputTokens,
    outputTokens: use.outputTokens
  })
}

/** US dollars for one drafted and checked assessment of typical length */
export function estimateCost(
  draftModel: string,
  reviewModel: string
): number | null {
  const draft = costOf(draftModel, TYPICAL_DRAFT)
  const review = costOf(reviewModel, TYPICAL_REVIEW)
  return draft === null || review === null ? null : draft + review
}

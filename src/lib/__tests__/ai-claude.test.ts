import { beforeEach, describe, expect, it, vi } from 'vitest'

import { requestClaude, toClaudeSchema } from '../ai-claude'

const { create, options } = vi.hoisted(() => ({
  create: vi.fn(),
  options: vi.fn()
}))
vi.mock('@anthropic-ai/foundry-sdk', () => ({
  default: class {
    messages = { create }
    constructor(given: unknown) {
      options(given)
    }
  }
}))

const REQUEST = {
  task: 'Drafting',
  kind: 'ra-draft' as const,
  system: 'Rules',
  user: 'Brief',
  temperature: 0.3,
  schema: {
    type: 'object',
    properties: {
      list: { type: 'array', maxItems: 5, items: { type: 'object' } }
    }
  }
}
const send = () =>
  requestClaude(REQUEST, {
    endpoint: 'https://aif-minato.cognitiveservices.azure.com/',
    apiKey: 'fake-key',
    deployment: 'claude-haiku-5-5',
    timeoutMs: 1000
  })

beforeEach(() => {
  vi.resetAllMocks()
  create.mockResolvedValue({
    stop_reason: 'end_turn',
    model: 'claude-haiku-5-5',
    content: [
      { type: 'thinking', thinking: '' },
      { type: 'text', text: '{"ok":true}' }
    ],
    usage: { input_tokens: 10, output_tokens: 20 }
  })
})

describe('requestClaude', () => {
  it('returns only the text, with the tokens used', async () => {
    expect(await send()).toEqual({
      content: '{"ok":true}',
      model: 'claude-haiku-5-5',
      inputTokens: 10,
      outputTokens: 20
    })
    expect(options).toHaveBeenCalledWith(
      expect.objectContaining({ resource: 'aif-minato', apiKey: 'fake-key' })
    )
  })

  it('leaves out the temperature, which these models refuse', async () => {
    await send()
    expect(create.mock.calls[0][0]).not.toHaveProperty('temperature')
  })

  it.each([
    ['max_tokens', 'cut short'],
    ['refusal', 'stopped early (refusal)'],
    ['schema_enforcement_failed', 'stopped early']
  ])('does not use an answer that ended with %s', async (reason, message) => {
    create.mockResolvedValue({ stop_reason: reason, content: [] })
    await expect(send()).rejects.toThrow(message)
  })
})

describe('toClaudeSchema', () => {
  it('closes every object and drops list limits', () => {
    expect(toClaudeSchema(REQUEST.schema)).toEqual({
      type: 'object',
      additionalProperties: false,
      properties: {
        list: {
          type: 'array',
          items: { type: 'object', additionalProperties: false }
        }
      }
    })
  })
})

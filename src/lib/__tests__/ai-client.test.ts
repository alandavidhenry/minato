import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  isAiDraftingConfigured,
  listTestModels,
  requestJson
} from '../ai-client'

const { mockClaude } = vi.hoisted(() => ({ mockClaude: vi.fn() }))
vi.mock('../ai-claude', () => ({
  isClaude: (name: string) => name.startsWith('claude-'),
  requestClaude: mockClaude
}))

const mockFetch = vi.fn()
const SCHEMA = { type: 'object', properties: { ok: { type: 'boolean' } } }
const REQUEST = {
  task: 'Risk assessment drafting',
  kind: 'ra-draft' as const,
  system: 'Rules',
  user: 'Brief',
  schema: SCHEMA
}

function ollamaReply(content: string, extra: object = {}) {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      model: 'qwen2.5:7b',
      message: { role: 'assistant', content },
      done_reason: 'stop',
      prompt_eval_count: 800,
      eval_count: 200,
      ...extra
    })
  })
}
const sentBody = () => JSON.parse(mockFetch.mock.calls[0][1].body)

beforeEach(() => {
  for (const name of [
    'AI_FOUNDRY_ENDPOINT',
    'AI_FOUNDRY_KEY',
    'AI_FOUNDRY_DEPLOYMENT_NAME',
    'AI_FOUNDRY_RA_DEPLOYMENT_NAME',
    'AI_FOUNDRY_REVIEW_DEPLOYMENT_NAME',
    'AI_FOUNDRY_TEST_MODELS',
    'OLLAMA_URL'
  ]) {
    vi.stubEnv(name, '')
  }
  vi.stubEnv('OLLAMA_MODEL', 'qwen2.5:7b')
  vi.stubGlobal('fetch', mockFetch)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

describe('isAiDraftingConfigured', () => {
  it('needs only a model name for Ollama', () => {
    expect(isAiDraftingConfigured()).toBe(true)
  })

  it('needs an endpoint, key and deployment for Foundry', () => {
    vi.stubEnv('OLLAMA_MODEL', '')
    expect(isAiDraftingConfigured()).toBe(false)
    vi.stubEnv('AI_FOUNDRY_ENDPOINT', 'https://ai.example.com')
    vi.stubEnv('AI_FOUNDRY_KEY', 'fake-key')
    expect(isAiDraftingConfigured()).toBe(false)
    vi.stubEnv('AI_FOUNDRY_DEPLOYMENT_NAME', 'small')
    expect(isAiDraftingConfigured()).toBe(true)
  })
})

function useFoundry() {
  vi.stubEnv('AI_FOUNDRY_ENDPOINT', 'https://ai.cognitiveservices.azure.com/')
  vi.stubEnv('AI_FOUNDRY_KEY', 'fake-key')
  vi.stubEnv('AI_FOUNDRY_DEPLOYMENT_NAME', 'small')
}
function foundryReply(content: string, finish_reason = 'stop') {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({ choices: [{ message: { content }, finish_reason }] })
  })
}

describe('listTestModels', () => {
  it('lists the local model and the known ones that are deployed', () => {
    expect(listTestModels()).toEqual(['local'])
    vi.stubEnv('AI_FOUNDRY_TEST_MODELS', 'claude-haiku-5-5, unknown,gpt-6-luna')
    expect(listTestModels()).toEqual(['local'])
    useFoundry()
    expect(listTestModels()).toEqual([
      'local',
      'claude-haiku-5-5',
      'gpt-6-luna'
    ])
  })
})

describe('requestJson with Foundry', () => {
  beforeEach(useFoundry)

  it('uses a named model, even when Ollama is set up', async () => {
    foundryReply('{"ok":true}')
    await requestJson({ ...REQUEST, model: 'DeepSeek-V4-Flash' })
    expect(mockFetch.mock.calls[0][0]).toBe(
      'https://ai.services.ai.azure.com/openai/v1/chat/completions'
    )
    expect(sentBody().model).toBe('DeepSeek-V4-Flash')
  })

  it('sends Claude models to their own API', async () => {
    mockClaude.mockResolvedValue({
      content: '{"ok":true}',
      model: 'claude-haiku-5-5',
      inputTokens: 1,
      outputTokens: 2
    })
    const { data } = await requestJson({
      ...REQUEST,
      model: 'claude-haiku-5-5'
    })
    expect(data).toEqual({ ok: true })
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it.each([
    ['small', '', ''],
    ['drafter', 'drafter', ''],
    ['checker', 'drafter', 'checker']
  ])('checks with %s', async (expected, draft, review) => {
    vi.stubEnv('OLLAMA_MODEL', '')
    vi.stubEnv('AI_FOUNDRY_RA_DEPLOYMENT_NAME', draft)
    vi.stubEnv('AI_FOUNDRY_REVIEW_DEPLOYMENT_NAME', review)
    foundryReply('{}')
    await requestJson({ ...REQUEST, kind: 'ra-review' })
    expect(sentBody().model).toBe(expected)
  })

  it('reads JSON inside a Markdown code block', async () => {
    foundryReply('```json\n{"ok":true}\n```')
    const { data } = await requestJson({ ...REQUEST, model: 'gpt-6-luna' })
    expect(data).toEqual({ ok: true })
  })

  it('says when the answer was cut short', async () => {
    foundryReply('{"ok":', 'length')
    await expect(
      requestJson({ ...REQUEST, model: 'gpt-6-luna' })
    ).rejects.toThrow('cut short')
  })
})

describe('requestJson with Ollama', () => {
  it('asks the local model for JSON in the given shape', async () => {
    ollamaReply('{"ok":true}')
    expect(await requestJson({ ...REQUEST, temperature: 0.3 })).toEqual({
      data: { ok: true },
      model: 'qwen2.5:7b',
      inputTokens: 800,
      outputTokens: 200
    })
    expect(mockFetch.mock.calls[0][0]).toBe('http://127.0.0.1:11434/api/chat')
    expect(sentBody()).toMatchObject({
      model: 'qwen2.5:7b',
      stream: false,
      format: SCHEMA,
      options: { temperature: 0.3 },
      messages: [
        { role: 'system', content: 'Rules' },
        { role: 'user', content: 'Brief' }
      ]
    })
  })

  it('sets a context larger than the Ollama default, which cuts prompts short', async () => {
    ollamaReply('{}')
    await requestJson({ ...REQUEST, maxOutputTokens: 50_000 })
    const { num_ctx, num_predict } = sentBody().options
    expect(num_ctx).toBe(16_384)
    expect(num_predict).toBeLessThan(num_ctx)
  })

  it('accepts any JSON when no shape is given', async () => {
    ollamaReply('{}')
    await requestJson({ ...REQUEST, schema: undefined })
    expect(sentBody().format).toBe('json')
  })

  it('is used before Foundry, at the address given', async () => {
    vi.stubEnv('OLLAMA_URL', 'http://gpu-box:11434/')
    vi.stubEnv('AI_FOUNDRY_ENDPOINT', 'https://ai.example.com')
    vi.stubEnv('AI_FOUNDRY_KEY', 'fake-key')
    vi.stubEnv('AI_FOUNDRY_DEPLOYMENT_NAME', 'small')
    ollamaReply('{}')
    await requestJson(REQUEST)
    expect(mockFetch.mock.calls[0][0]).toBe('http://gpu-box:11434/api/chat')
    expect(mockFetch.mock.calls[0][1].headers).not.toHaveProperty('api-key')
  })

  it('says when the answer was cut short', async () => {
    ollamaReply('{"ok":', { done_reason: 'length' })
    await expect(requestJson(REQUEST)).rejects.toThrow('cut short')
  })

  it('refuses an answer that is not JSON', async () => {
    ollamaReply('Sure! Here it is')
    await expect(requestJson(REQUEST)).rejects.toThrow('not valid JSON')
  })

  it('refuses an empty answer', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) })
    await expect(requestJson(REQUEST)).rejects.toThrow('no content')
  })

  it('says how to fix a missing model', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      text: async () => '{"error":"model \'qwen2.5:7b\' not found"}'
    })
    await expect(requestJson(REQUEST)).rejects.toThrow(
      /Risk assessment drafting failed \(404 Not Found\).*not found/
    )
  })

  it('says when Ollama is not running', async () => {
    mockFetch.mockRejectedValue(new TypeError('fetch failed'))
    await expect(requestJson(REQUEST)).rejects.toThrow(
      'could not reach Ollama at http://127.0.0.1:11434'
    )
  })

  it('does not call a timeout a connection problem', async () => {
    mockFetch.mockRejectedValue(new DOMException('Timed out', 'TimeoutError'))
    await expect(requestJson(REQUEST)).rejects.toThrow('took longer than')
  })
})

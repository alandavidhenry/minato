// A model running on this computer with Ollama (https://ollama.com), for
// development without Azure. Call it through ai-client.ts.
import { assertOk, type AiReply, type AiRequest } from './ai-request'

// Not "localhost": Node may try IPv6 first, where Ollama does not listen
const DEFAULT_URL = 'http://127.0.0.1:11434'
// Ollama's default context is small, and it cuts a longer prompt without
// saying so. This holds the longest drafting prompt and its answer.
const CONTEXT_TOKENS = 16_384
// Small models can repeat themselves until they are stopped
const MAX_OUTPUT_TOKENS = 6000
// Loading the model and writing a long draft is slow on an ordinary computer.
// Node's fetch gives up by itself after 300 seconds.
const TIMEOUT_MS = 280_000

export function isOllamaConfigured(): boolean {
  return Boolean(process.env.OLLAMA_MODEL)
}

function connectionError(task: string, url: string, error: unknown): Error {
  const timedOut = error instanceof Error && error.name === 'TimeoutError'
  return new Error(
    timedOut
      ? `${task} failed: Ollama took longer than ${TIMEOUT_MS / 1000} seconds.`
      : `${task} failed: could not reach Ollama at ${url}. Is it running?`,
    { cause: error }
  )
}

export async function requestOllama({
  task,
  system,
  user,
  schema,
  temperature,
  maxOutputTokens = MAX_OUTPUT_TOKENS
}: AiRequest): Promise<AiReply> {
  const model = process.env.OLLAMA_MODEL ?? ''
  const url = (process.env.OLLAMA_URL || DEFAULT_URL).replace(/\/$/, '')

  const response = await fetch(`${url}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      model,
      stream: false,
      format: schema ?? 'json',
      options: {
        num_ctx: CONTEXT_TOKENS,
        num_predict: Math.min(maxOutputTokens, MAX_OUTPUT_TOKENS),
        ...(temperature !== undefined && { temperature })
      },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ]
    })
  }).catch((error: unknown) => {
    throw connectionError(task, url, error)
  })
  await assertOk(response, task)

  const payload = await response.json()
  if (payload?.done_reason === 'length') {
    throw new Error(`${task} failed: the answer was cut short.`)
  }
  return {
    content: payload?.message?.content,
    model,
    inputTokens: payload?.prompt_eval_count ?? null,
    outputTokens: payload?.eval_count ?? null
  }
}

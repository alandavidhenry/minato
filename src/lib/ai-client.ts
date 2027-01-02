// The one place that asks an AI model for anything. Azure AI Foundry is used
// when deployed. Setting OLLAMA_MODEL uses a local model instead, for
// development. Results are always suggestions: a person reviews them before
// anything is saved for use or signed.
import {
  isFoundryConfigured,
  listFoundryTestModels,
  requestFoundry
} from './ai-foundry'
import { LOCAL_MODEL } from './ai-models'
import { isOllamaConfigured, requestOllama } from './ai-ollama'

import type { AiReply, AiRequest } from './ai-request'

export interface AiJsonResult extends Omit<AiReply, 'content'> {
  data: unknown
}

export function isAiDraftingConfigured(): boolean {
  return isOllamaConfigured() || isFoundryConfigured('ra-draft')
}

/** Ids of the models that can be tested now */
export function listTestModels(): string[] {
  return [
    ...(isOllamaConfigured() ? [LOCAL_MODEL] : []),
    ...listFoundryTestModels()
  ]
}

function usesOllama(model: string | undefined): boolean {
  return model ? model === LOCAL_MODEL : isOllamaConfigured()
}

// Some models wrap their answer in a Markdown code block
function unwrap(content: string): string {
  return content
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
}

export async function requestJson(request: AiRequest): Promise<AiJsonResult> {
  const { task } = request
  const { content, ...usage } = usesOllama(request.model)
    ? await requestOllama(request)
    : await requestFoundry(request)

  if (typeof content !== 'string' || !content) {
    throw new Error(`${task} failed: model returned no content.`)
  }
  try {
    return { data: JSON.parse(unwrap(content)), ...usage }
  } catch {
    throw new Error(`${task} failed: model response was not valid JSON.`)
  }
}

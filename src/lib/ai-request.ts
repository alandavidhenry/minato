// What the AI services share. Call them through ai-client.ts.
import type { AiKind } from './ai-usage'

/** 'ra-review' is part of a draft, so it has no allowance of its own */
export type AiTask = AiKind | 'ra-review'

export interface AiRequest {
  /** Starts every error message, e.g. 'Risk assessment drafting' */
  task: string
  /** Chooses the model, unless one is named */
  kind: AiTask
  /** An id from ai-models.ts, for the owner test page */
  model?: string
  system: string
  user: string
  /** JSON Schema of the answer. Claude and local models are held to it. */
  schema?: object
  /** Leave out for reasoning models, which refuse it */
  temperature?: number
  maxOutputTokens?: number
  /** Azure only. A local model always gets longer. */
  timeoutMs?: number
}

/** A model's answer, before it is read as JSON */
export interface AiReply {
  content: unknown
  model: string
  inputTokens: number | null
  outputTokens: number | null
}

export async function assertOk(
  response: Response,
  task: string
): Promise<void> {
  if (response.ok) return
  const detail = await response.text().catch(() => '')
  throw new Error(
    `${task} failed (${response.status} ${response.statusText})` +
      (detail ? `: ${detail}` : '')
  )
}

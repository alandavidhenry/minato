// Claude deployments on Azure AI Foundry. They use Anthropic's API, not the
// OpenAI one the other models share. Called by ai-foundry.ts.
import AnthropicFoundry from '@anthropic-ai/foundry-sdk'

import type { AiReply, AiRequest } from './ai-request'

const DEFAULT_MAX_TOKENS = 8000

export function isClaude(deployment: string): boolean {
  return deployment.startsWith('claude-')
}

const LIST_LIMITS = ['minItems', 'maxItems']

/** Claude's structured outputs need closed objects and refuse list limits */
export function toClaudeSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toClaudeSchema)
  if (!schema || typeof schema !== 'object') return schema
  const closed = Object.entries(schema)
    .filter(([key]) => !LIST_LIMITS.includes(key))
    .map(([key, value]) => [key, toClaudeSchema(value)])
  return {
    ...Object.fromEntries(closed),
    ...('type' in schema &&
      schema.type === 'object' && { additionalProperties: false })
  }
}

export async function requestClaude(
  { task, system, user, schema, maxOutputTokens }: AiRequest,
  {
    endpoint,
    apiKey,
    deployment,
    timeoutMs
  }: {
    endpoint: string
    apiKey: string
    deployment: string
    timeoutMs: number
  }
): Promise<AiReply> {
  const client = new AnthropicFoundry({
    apiKey,
    // https://<resource>.cognitiveservices.azure.com
    resource: new URL(endpoint).hostname.split('.')[0],
    timeout: timeoutMs,
    // A retry after a timeout would outlast the web request
    maxRetries: 0
  })

  // No temperature: these models refuse it. No fallback model: a comparison
  // must show what the chosen one did.
  const message = await client.messages.create({
    model: deployment,
    max_tokens: maxOutputTokens ?? DEFAULT_MAX_TOKENS,
    system,
    messages: [{ role: 'user', content: user }],
    output_config: {
      effort: 'medium',
      ...(schema && {
        format: {
          type: 'json_schema' as const,
          schema: toClaudeSchema(schema) as Record<string, unknown>
        }
      })
    }
  })

  if (message.stop_reason !== 'end_turn') {
    throw new Error(
      message.stop_reason === 'max_tokens'
        ? `${task} failed: the answer was cut short.`
        : `${task} failed: the model stopped early (${message.stop_reason}).`
    )
  }
  return {
    content: message.content
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join(''),
    model: message.model,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens
  }
}

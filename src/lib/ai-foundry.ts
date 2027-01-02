// The Azure AI Foundry model deployments (infrastructure/modules/ai_foundry/).
// Call them through ai-client.ts.
import { isClaude, requestClaude } from './ai-claude'
import { AI_MODELS } from './ai-models'
import {
  assertOk,
  type AiReply,
  type AiRequest,
  type AiTask
} from './ai-request'

const TIMEOUT_MS = 120_000

/** Drafting and checking may use stronger models than question suggestions */
function getDeployment(kind: AiTask): string | undefined {
  const shared = process.env.AI_FOUNDRY_DEPLOYMENT_NAME
  if (kind === 'questions') return shared
  const draft = process.env.AI_FOUNDRY_RA_DEPLOYMENT_NAME || shared
  return kind === 'ra-review'
    ? process.env.AI_FOUNDRY_REVIEW_DEPLOYMENT_NAME || draft
    : draft
}

export function isFoundryConfigured(kind: AiTask): boolean {
  return Boolean(
    process.env.AI_FOUNDRY_ENDPOINT &&
    process.env.AI_FOUNDRY_KEY &&
    getDeployment(kind)
  )
}

/** Models an owner has deployed for testing, as listed in the environment */
export function listFoundryTestModels(): string[] {
  if (!process.env.AI_FOUNDRY_ENDPOINT || !process.env.AI_FOUNDRY_KEY) return []
  const deployed = (process.env.AI_FOUNDRY_TEST_MODELS ?? '')
    .split(',')
    .map((name) => name.trim())
  return AI_MODELS.map((model) => model.id).filter((id) =>
    deployed.includes(id)
  )
}

export async function requestFoundry(request: AiRequest): Promise<AiReply> {
  const { task, kind, system, user, temperature, maxOutputTokens } = request
  const endpoint = process.env.AI_FOUNDRY_ENDPOINT
  const apiKey = process.env.AI_FOUNDRY_KEY
  const deployment = request.model ?? getDeployment(kind)
  const timeoutMs = request.timeoutMs ?? TIMEOUT_MS
  if (!endpoint || !apiKey || !deployment) {
    throw new Error(
      `AI_FOUNDRY_ENDPOINT, AI_FOUNDRY_KEY, and AI_FOUNDRY_DEPLOYMENT_NAME must be configured for ${task.toLowerCase()}.`
    )
  }
  if (isClaude(deployment)) {
    return requestClaude(request, { endpoint, apiKey, deployment, timeoutMs })
  }

  // The v1 route serves every maker's models, not only OpenAI's. It is
  // documented on this host, but Terraform gives the cognitiveservices one.
  const host = endpoint
    .replace(/\/$/, '')
    .replace('.cognitiveservices.azure.com', '.services.ai.azure.com')
  const url = `${host}/openai/v1/chat/completions`
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model: deployment,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ],
      response_format: { type: 'json_object' },
      ...(temperature !== undefined && { temperature }),
      ...(maxOutputTokens && { max_completion_tokens: maxOutputTokens })
    })
  })
  await assertOk(response, task)

  const payload = await response.json()
  const choice = payload?.choices?.[0]
  if (choice?.finish_reason === 'length') {
    throw new Error(`${task} failed: the answer was cut short.`)
  }
  return {
    content: choice?.message?.content,
    model: typeof payload?.model === 'string' ? payload.model : deployment,
    inputTokens: payload?.usage?.prompt_tokens ?? null,
    outputTokens: payload?.usage?.completion_tokens ?? null
  }
}

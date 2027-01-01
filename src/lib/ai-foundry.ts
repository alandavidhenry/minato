// The one place that calls the Azure AI Foundry model deployments
// (infrastructure/modules/ai_foundry/). Results are always suggestions: a
// person reviews them before anything is saved for use or signed.
const DEFAULT_API_VERSION = '2024-10-21'
const TIMEOUT_MS = 120_000

export interface AiJsonResult {
  data: unknown
  model: string
  inputTokens: number | null
  outputTokens: number | null
}

/** Drafting may use a stronger model than question suggestions */
export function getRiskAssessmentDeployment(): string | undefined {
  return (
    process.env.AI_FOUNDRY_RA_DEPLOYMENT_NAME ||
    process.env.AI_FOUNDRY_DEPLOYMENT_NAME
  )
}

export function isAiDraftingConfigured(): boolean {
  return Boolean(
    process.env.AI_FOUNDRY_ENDPOINT &&
    process.env.AI_FOUNDRY_KEY &&
    getRiskAssessmentDeployment()
  )
}

/** `task` starts every error message, e.g. 'Risk assessment drafting' */
export async function requestJson({
  task,
  deployment,
  system,
  user,
  temperature,
  maxOutputTokens
}: {
  task: string
  deployment: string | undefined
  system: string
  user: string
  /** Leave out for reasoning models, which refuse it */
  temperature?: number
  maxOutputTokens?: number
}): Promise<AiJsonResult> {
  const endpoint = process.env.AI_FOUNDRY_ENDPOINT
  const apiKey = process.env.AI_FOUNDRY_KEY
  if (!endpoint || !apiKey || !deployment) {
    throw new Error(
      `AI_FOUNDRY_ENDPOINT, AI_FOUNDRY_KEY, and AI_FOUNDRY_DEPLOYMENT_NAME must be configured for ${task.toLowerCase()}.`
    )
  }
  const apiVersion = process.env.AI_FOUNDRY_API_VERSION ?? DEFAULT_API_VERSION
  const url = `${endpoint.replace(/\/$/, '')}/openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ],
      response_format: { type: 'json_object' },
      ...(temperature !== undefined && { temperature }),
      ...(maxOutputTokens && { max_completion_tokens: maxOutputTokens })
    })
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(
      `${task} failed (${response.status} ${response.statusText})` +
        (detail ? `: ${detail}` : '')
    )
  }

  const payload = await response.json()
  const content = payload?.choices?.[0]?.message?.content
  if (typeof content !== 'string') {
    throw new Error(`${task} failed: model returned no content.`)
  }

  let data: unknown
  try {
    data = JSON.parse(content)
  } catch {
    throw new Error(`${task} failed: model response was not valid JSON.`)
  }
  return {
    data,
    model: typeof payload.model === 'string' ? payload.model : deployment,
    inputTokens: payload.usage?.prompt_tokens ?? null,
    outputTokens: payload.usage?.completion_tokens ?? null
  }
}

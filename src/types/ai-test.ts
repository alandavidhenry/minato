// Runs on the owner AI test page (/admin/ai-test). Safe in client code.
import type { AiModelInfo } from '@/lib/ai-models'
import type { DraftBrief } from '@/lib/risk-assessment-brief'
import type { GenerationResult } from '@/lib/risk-assessment-generation'

/** One draft and check, with what was asked for and of which models */
export interface TestRun extends GenerationResult {
  /** The inputs as they were when run, not as the form is now */
  brief: DraftBrief
  draftModel: string
  reviewModel: string
}

/** US dollars. Null when the model or its token use is unknown. */
export interface RunCosts {
  draftCost: number | null
  reviewCost: number | null
}

/** A kept run. Costs and model details are as they were when it was saved. */
export interface SavedTestRun extends TestRun, RunCosts {
  id: string
  /** ISO 8601 */
  createdAt: string
  /** Null for the local model */
  draftModelInfo: AiModelInfo | null
  reviewModelInfo: AiModelInfo | null
}

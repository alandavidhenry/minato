import type { ComprehensionQuestion } from '@/types/comprehension-question'
import type { FormField } from '@/types/form-schema'
import type { RiskAssessmentContent, RiskHazard } from '@/types/risk-assessment'
import type { TemplateSnapshot } from '@/types/template-version-history'

export interface DiffItem<T> {
  status: 'added' | 'removed' | 'unchanged' | 'changed'
  id: string
  before: T | null
  after: T | null
}

export interface TemplateVersionDiff {
  title: { before: string; after: string; changed: boolean }
  description: { before: string | null; after: string | null; changed: boolean }
  formFields: DiffItem<FormField>[]
  questions: DiffItem<ComprehensionQuestion>[]
  // Risk assessments only: hazard rows by id, and everything else in the
  // content (activity, notices, location, review period, assessment record)
  hazards: DiffItem<RiskHazard>[]
  riskAssessmentHeader: {
    before: RiskAssessmentHeader | null
    after: RiskAssessmentHeader | null
    changed: boolean
  }
}

export type RiskAssessmentHeader = Omit<RiskAssessmentContent, 'hazards'>

function riskAssessmentHeader(
  content: RiskAssessmentContent | null | undefined
): RiskAssessmentHeader | null {
  if (!content) return null
  const header: Partial<RiskAssessmentContent> = { ...content }
  delete header.hazards
  return header as RiskAssessmentHeader
}

function diffById<T extends { id: string }>(
  before: T[] | null,
  after: T[] | null
): DiffItem<T>[] {
  const beforeList = before ?? []
  const afterList = after ?? []
  const afterMap = new Map(afterList.map((item) => [item.id, item]))
  const seen = new Set<string>()
  const result: DiffItem<T>[] = []

  for (const beforeItem of beforeList) {
    seen.add(beforeItem.id)
    const afterItem = afterMap.get(beforeItem.id)
    if (!afterItem) {
      result.push({
        status: 'removed',
        id: beforeItem.id,
        before: beforeItem,
        after: null
      })
    } else {
      const unchanged = JSON.stringify(beforeItem) === JSON.stringify(afterItem)
      result.push({
        status: unchanged ? 'unchanged' : 'changed',
        id: beforeItem.id,
        before: beforeItem,
        after: afterItem
      })
    }
  }

  for (const afterItem of afterList) {
    if (!seen.has(afterItem.id)) {
      result.push({
        status: 'added',
        id: afterItem.id,
        before: null,
        after: afterItem
      })
    }
  }

  return result
}

export function diffTemplateSnapshots(
  before: TemplateSnapshot,
  after: TemplateSnapshot
): TemplateVersionDiff {
  return {
    title: {
      before: before.title,
      after: after.title,
      changed: before.title !== after.title
    },
    description: {
      before: before.description,
      after: after.description,
      changed: before.description !== after.description
    },
    formFields: diffById(before.formSchema, after.formSchema),
    questions: diffById(before.questions, after.questions),
    hazards: diffById(
      before.riskAssessment?.hazards ?? null,
      after.riskAssessment?.hazards ?? null
    ),
    riskAssessmentHeader: diffHeader(before, after)
  }
}

function diffHeader(
  before: TemplateSnapshot,
  after: TemplateSnapshot
): TemplateVersionDiff['riskAssessmentHeader'] {
  const beforeHeader = riskAssessmentHeader(before.riskAssessment)
  const afterHeader = riskAssessmentHeader(after.riskAssessment)
  return {
    before: beforeHeader,
    after: afterHeader,
    changed: JSON.stringify(beforeHeader) !== JSON.stringify(afterHeader)
  }
}

// Template fields that make up a version's content (the same fields a
// TemplateSnapshot captures). Review settings are deliberately excluded.
export const TEMPLATE_CONTENT_KEYS = [
  'title',
  'description',
  'formSchema',
  'questions',
  'category',
  'sourceType',
  'uploadMode',
  'sourceDocBlobPath',
  'sourceDocOriginalBlobPath',
  'sourceDocFileName',
  'riskAssessment'
] as const

export type TemplateContentKey = (typeof TEMPLATE_CONTENT_KEYS)[number]

// True when an update sends a content field whose value differs from the
// stored one. Fields absent from the update (undefined) are not changes.
export function hasTemplateContentChanged(
  before: Partial<Record<TemplateContentKey, unknown>>,
  updates: Partial<Record<TemplateContentKey, unknown>>
): boolean {
  return TEMPLATE_CONTENT_KEYS.some((key) => {
    const next = updates[key]
    if (next === undefined) return false
    return JSON.stringify(next ?? null) !== JSON.stringify(before[key] ?? null)
  })
}

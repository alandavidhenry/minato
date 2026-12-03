import type { ComprehensionQuestion } from '@/types/comprehension-question'
import type { FormField } from '@/types/form-schema'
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
    questions: diffById(before.questions, after.questions)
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
  'sourceDocFileName'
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

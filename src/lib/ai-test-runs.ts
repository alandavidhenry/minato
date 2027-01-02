// Saved runs from the owner AI test page, so models can be compared later.
// Owner admins only: guard every caller with requireOwner.
import type { Prisma } from '@/generated/prisma/client'
import { actualCost, findAiModel, type AiModelInfo } from '@/lib/ai-models'
import prisma from '@/lib/prisma'
import { toJsonValue } from '@/lib/prisma-json'
import { parseBrief } from '@/lib/risk-assessment-draft'
import type { SavedTestRun, TestRun } from '@/types/ai-test'

// Enough to compare many models without the list growing for ever
const LIST_LIMIT = 100

type Fields = Record<string, unknown>

const isObject = (value: unknown): value is Fields =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string'
const isName = (value: unknown): value is string =>
  isText(value) && value !== ''
const isCount = (value: unknown): value is number | null =>
  value === null || Number.isFinite(value)
const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isText)

const HAZARD_TEXT = [
  'id',
  'hazard',
  'personsAtRisk',
  'existingControls',
  'furtherActions'
]

function isContent(value: unknown): boolean {
  return (
    isObject(value) &&
    isText(value.processOrActivity) &&
    isTexts(value.notices) &&
    Array.isArray(value.hazards) &&
    value.hazards.every(
      (hazard) =>
        isObject(hazard) && HAZARD_TEXT.every((key) => isText(hazard[key]))
    )
  )
}

function isReview(value: unknown): boolean {
  if (value === null) return true
  return (
    isObject(value) &&
    isTexts(value.addedHazards) &&
    Array.isArray(value.concerns) &&
    value.concerns.every(
      (concern) => isObject(concern) && isText(concern.problem)
    ) &&
    isText(value.model) &&
    isCount(value.inputTokens) &&
    isCount(value.outputTokens)
  )
}

/** A run sent back by the test page, or null when it cannot be shown again */
export function parseTestRun(value: unknown): TestRun | null {
  if (!isObject(value)) return null
  const brief = parseBrief(value.brief)
  const usable =
    brief &&
    isName(value.draftModel) &&
    isName(value.reviewModel) &&
    isText(value.title) &&
    isContent(value.content) &&
    isTexts(value.sourceIds) &&
    isText(value.model) &&
    isCount(value.inputTokens) &&
    isCount(value.outputTokens) &&
    isReview(value.review) &&
    (value.reviewError === null || isText(value.reviewError)) &&
    Number.isFinite(value.draftMs) &&
    Number.isFinite(value.reviewMs)
  if (!usable) return null

  const run = value as unknown as TestRun
  return {
    brief,
    draftModel: run.draftModel,
    reviewModel: run.reviewModel,
    title: run.title,
    content: run.content,
    sourceIds: run.sourceIds,
    model: run.model,
    inputTokens: run.inputTokens,
    outputTokens: run.outputTokens,
    review: run.review,
    reviewError: run.reviewError,
    draftMs: run.draftMs,
    reviewMs: run.reviewMs
  }
}

type Row = Awaited<ReturnType<typeof prisma.aiTestRun.create>>

function toSavedRun(row: Row): SavedTestRun {
  const result = row.result as unknown as Omit<
    TestRun,
    'brief' | 'draftModel' | 'reviewModel'
  >
  return {
    ...result,
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    brief: row.brief as unknown as TestRun['brief'],
    draftModel: row.draftModel,
    reviewModel: row.reviewModel,
    draftModelInfo: row.draftModelInfo as unknown as AiModelInfo | null,
    reviewModelInfo: row.reviewModelInfo as unknown as AiModelInfo | null,
    draftCost: row.draftCost,
    reviewCost: row.reviewCost
  }
}

export async function createTestRun(
  run: TestRun,
  userId: string
): Promise<SavedTestRun> {
  const { brief, draftModel, reviewModel, ...result } = run
  const row = await prisma.aiTestRun.create({
    data: {
      createdById: userId,
      brief: brief as unknown as Prisma.InputJsonValue,
      draftModel,
      reviewModel,
      draftModelInfo: toJsonValue(findAiModel(draftModel) ?? null),
      reviewModelInfo: toJsonValue(findAiModel(reviewModel) ?? null),
      draftCost: actualCost(draftModel, result),
      reviewCost: actualCost(reviewModel, result.review),
      result: result as unknown as Prisma.InputJsonValue
    }
  })
  return toSavedRun(row)
}

/** Newest first */
export async function listTestRuns(): Promise<SavedTestRun[]> {
  const rows = await prisma.aiTestRun.findMany({
    orderBy: { createdAt: 'desc' },
    take: LIST_LIMIT
  })
  return rows.map(toSavedRun)
}

/** False when there was no such run */
export async function deleteTestRun(id: string): Promise<boolean> {
  const { count } = await prisma.aiTestRun.deleteMany({ where: { id } })
  return count > 0
}

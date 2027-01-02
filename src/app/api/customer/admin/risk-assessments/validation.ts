// Checks on what a risk assessment request sends
import { NextRequest, NextResponse } from 'next/server'

import { getQuestionsError } from '@/components/risk-assessment/question-validation'
import { isValidReviewPeriod } from '@/lib/review-dates'
import { isRiskAssessmentContent } from '@/lib/risk-matrix'
import type { ComprehensionQuestion } from '@/types/comprehension-question'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

export const MAX_TITLE_LENGTH = 200
const MAX_CONTENT_LENGTH = 300_000
const MAX_HAZARDS = 100
const MAX_NOTICES = 30
export const MAX_REASON_LENGTH = 1000

export function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status })
}

export async function readBody(
  request: NextRequest
): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json()
    return typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

export function parseTitle(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const title = value.trim()
  return title && title.length <= MAX_TITLE_LENGTH ? title : null
}

export function parseUpdatedAt(value: unknown): string | null {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
    ? value
    : null
}

/** What completing and submitting both send */
export function parseChange(
  body: Record<string, unknown>
): { updatedAt: string; changeReason?: string } | { error: string } {
  const updatedAt = parseUpdatedAt(body.updatedAt)
  if (!updatedAt) return { error: 'Missing required field: updatedAt' }
  const changeReason =
    typeof body.changeReason === 'string' ? body.changeReason.trim() : undefined
  if (changeReason && changeReason.length > MAX_REASON_LENGTH) {
    return { error: `Keep the reason to ${MAX_REASON_LENGTH} characters` }
  }
  return { updatedAt, changeReason }
}

type ParsedText =
  | {
      error: null
      title: string
      content: RiskAssessmentContent
      questions: ComprehensionQuestion[] | null
    }
  | { error: string }

export function parseText(body: Record<string, unknown>): ParsedText {
  const title = parseTitle(body.title)
  if (!title) {
    return { error: `Enter a title of up to ${MAX_TITLE_LENGTH} characters.` }
  }

  const { content } = body
  if (!isRiskAssessmentContent(content)) {
    return { error: 'Invalid risk assessment content' }
  }
  if (
    content.hazards.length > MAX_HAZARDS ||
    content.notices.length > MAX_NOTICES ||
    JSON.stringify(content).length > MAX_CONTENT_LENGTH
  ) {
    return { error: 'This risk assessment is too large to save.' }
  }
  if (
    content.reviewPeriodMonths != null &&
    !isValidReviewPeriod(content.reviewPeriodMonths)
  ) {
    return {
      error: 'reviewPeriodMonths must be a whole number of months, 1-120'
    }
  }

  const questions = body.questions ?? []
  const questionsError = getQuestionsError(questions)
  if (questionsError) return { error: questionsError }
  const list = questions as ComprehensionQuestion[]

  return {
    error: null,
    title,
    content,
    questions: list.length > 0 ? list : null
  }
}

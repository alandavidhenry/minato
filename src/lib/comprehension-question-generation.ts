// src/lib/comprehension-question-generation.ts
// Asks the AI model (ai-client.ts) to draft candidate comprehension
// questions from a template's source text. Generated questions are never
// persisted directly - the caller returns them to the admin as suggestions,
// which are only saved once the admin reviews/edits and clicks Save/Publish
// through the existing template-editing flow (human-review gate).
import type { ComprehensionQuestion } from '@/types/comprehension-question'

import { requestJson } from './ai-client'
import {
  failAiGeneration,
  finishAiGeneration,
  reserveAiGeneration
} from './ai-usage'

const DEFAULT_QUESTION_COUNT = 3

const QUESTIONS_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: {
            type: 'array',
            items: { type: 'string' },
            minItems: 4,
            maxItems: 4
          },
          answer: { type: 'string' }
        },
        required: ['question', 'options', 'answer']
      }
    }
  },
  required: ['questions']
}

interface RawGeneratedQuestion {
  question?: unknown
  options?: unknown
  answer?: unknown
}

function normalizeQuestion(
  raw: RawGeneratedQuestion
): { question: string; options: string[]; answer: string } | null {
  if (typeof raw.question !== 'string' || raw.question.trim().length === 0) {
    return null
  }
  if (!Array.isArray(raw.options)) return null

  const options = raw.options
    .filter((o): o is string => typeof o === 'string')
    .map((o) => o.trim())
    .filter((o) => o.length > 0)
  const uniqueOptions = new Set(options)

  if (uniqueOptions.size < 2 || uniqueOptions.size !== options.length) {
    return null
  }
  if (typeof raw.answer !== 'string') return null

  const answer = raw.answer.trim()
  if (!options.includes(answer)) return null

  return { question: raw.question.trim(), options, answer }
}

function buildPrompt(sourceText: string, count: number): string {
  return (
    `You are generating comprehension-check questions for a workplace health & safety document. ` +
    `Read the document text below and produce exactly ${count} multiple-choice questions that verify a reader ` +
    `has understood key, safety-relevant points. Each question must have exactly 4 answer options, with exactly ` +
    `one correct answer that is a verbatim copy of one of the options. Questions and options must be grounded ` +
    `strictly in the provided text - do not invent facts not present in it.\n\n` +
    `Respond with ONLY a JSON object of the form ` +
    `{"questions": [{"question": string, "options": string[4], "answer": string}]}, no markdown fencing.\n\n` +
    `Document text:\n"""\n${sourceText}\n"""`
  )
}

async function requestQuestions(sourceText: string, count: number) {
  const { data, ...usage } = await requestJson({
    task: 'Comprehension question generation',
    kind: 'questions',
    system:
      'You write concise, accurate multiple-choice comprehension questions for health & safety documents.',
    user: buildPrompt(sourceText, count),
    schema: QUESTIONS_SCHEMA
  })
  const parsed = (data ?? {}) as { questions?: RawGeneratedQuestion[] }

  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : []
  const validQuestions: ComprehensionQuestion[] = rawQuestions
    .map(normalizeQuestion)
    .filter(
      (q): q is { question: string; options: string[]; answer: string } =>
        q !== null
    )
    .map((q) => ({ id: crypto.randomUUID(), ...q }))

  if (validQuestions.length === 0) {
    throw new Error(
      'Comprehension question generation failed: the model did not return any usable questions.'
    )
  }

  return { questions: validQuestions, usage }
}

/** For owner admins, whose use is not limited */
export async function generateComprehensionQuestions(
  sourceText: string,
  count: number = DEFAULT_QUESTION_COUNT
): Promise<ComprehensionQuestion[]> {
  return (await requestQuestions(sourceText, count)).questions
}

/** For a company: null when its monthly allowance is used up */
export async function suggestCompanyQuestions(
  sourceText: string,
  { companyId, userId }: { companyId: string; userId: string }
): Promise<ComprehensionQuestion[] | null> {
  const reservation = await reserveAiGeneration({
    companyId,
    userId,
    kind: 'questions'
  })
  if (!reservation.ok) return null

  try {
    const { questions, usage } = await requestQuestions(
      sourceText,
      DEFAULT_QUESTION_COUNT
    )
    await finishAiGeneration(reservation.id, usage)
    return questions
  } catch (error) {
    await failAiGeneration(reservation.id)
    throw error
  }
}

// What a saved comprehension question must look like. Shared by the API and UI.
import type { ComprehensionQuestion } from '@/types/comprehension-question'

export const MAX_QUESTIONS = 30
export const MAX_OPTIONS = 10
const MAX_QUESTION_LENGTH = 1000
const MAX_OPTION_LENGTH = 500

function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim() !== '' && value.length <= max
}

/** The first problem with the list, or null when every question is valid */
export function getQuestionsError(questions: unknown): string | null {
  if (!Array.isArray(questions)) return 'Questions must be a list.'
  if (questions.length > MAX_QUESTIONS) {
    return `Use no more than ${MAX_QUESTIONS} questions.`
  }
  const ids = new Set<string>()
  for (const [index, value] of questions.entries()) {
    const q = (value ?? {}) as Partial<ComprehensionQuestion>
    const name = `Question ${index + 1}`
    if (!isText(q.id, 100) || ids.has(q.id)) return `${name} has no valid id.`
    ids.add(q.id)
    if (!isText(q.question, MAX_QUESTION_LENGTH)) {
      return `${name} needs question text.`
    }
    const { options } = q
    if (
      !Array.isArray(options) ||
      options.length < 2 ||
      options.length > MAX_OPTIONS ||
      !options.every((o) => isText(o, MAX_OPTION_LENGTH))
    ) {
      return `${name} needs 2 to ${MAX_OPTIONS} answer options, each with text.`
    }
    if (new Set(options).size !== options.length) {
      return `${name} has the same option twice.`
    }
    if (!isText(q.answer, MAX_OPTION_LENGTH) || !options.includes(q.answer)) {
      return `${name} needs a correct answer.`
    }
  }
  return null
}

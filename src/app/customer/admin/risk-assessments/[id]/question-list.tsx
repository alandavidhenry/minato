import type { ComprehensionQuestion } from '@/types/comprehension-question'

/** The questions workers are asked, with their answers */
export function QuestionList({
  questions
}: {
  readonly questions: ComprehensionQuestion[] | null
}) {
  if (!questions || questions.length === 0) return null
  return (
    <section className='space-y-2' aria-labelledby='ra-questions'>
      <h2 id='ra-questions' className='text-sm font-semibold'>
        Questions
      </h2>
      <ol className='list-decimal space-y-2 pl-5 text-sm'>
        {questions.map((q) => (
          <li key={q.id}>
            {q.question}
            <span className='block text-muted-foreground'>
              Answer: {q.answer}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

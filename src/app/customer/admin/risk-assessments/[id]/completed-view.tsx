'use client'

// A completed assessment with nothing waiting: what workers read and sign
import { CheckCheck, Download, Pencil, Send } from 'lucide-react'

import { RiskAssessmentView } from '@/components/risk-assessment/risk-assessment-view'
import { Button } from '@/components/ui/button'
import type { RiskAssessmentText } from '@/lib/company-risk-assessments'

export function CompletedView({
  text,
  reviewDueAt,
  pdfHref,
  canApprove,
  onEdit,
  onAssign,
  onReviewed
}: {
  readonly text: RiskAssessmentText
  readonly reviewDueAt: string | null
  readonly pdfHref: string
  readonly canApprove: boolean
  readonly onEdit: () => void
  readonly onAssign: () => void
  readonly onReviewed: () => void
}) {
  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap gap-2 print:hidden'>
        <Button onClick={onEdit}>
          <Pencil className='h-4 w-4' /> Edit
        </Button>
        {canApprove && (
          <Button variant='outline' onClick={onAssign}>
            <Send className='h-4 w-4' /> Assign
          </Button>
        )}
        <Button variant='outline' asChild>
          <a href={pdfHref} target='_blank' rel='noreferrer'>
            <Download className='h-4 w-4' /> Download PDF
          </a>
        </Button>
        {canApprove && (
          <Button variant='outline' onClick={onReviewed}>
            <CheckCheck className='h-4 w-4' /> Reviewed, no changes
          </Button>
        )}
      </div>
      <RiskAssessmentView
        title={text.title}
        content={text.content}
        reviewDueAt={reviewDueAt}
      />
      {text.questions && text.questions.length > 0 && (
        <section className='space-y-2' aria-labelledby='ra-questions'>
          <h2 id='ra-questions' className='text-sm font-semibold'>
            Questions
          </h2>
          <ol className='list-decimal space-y-2 pl-5 text-sm'>
            {text.questions.map((q) => (
              <li key={q.id}>
                {q.question}
                <span className='block text-muted-foreground'>
                  Answer: {q.answer}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}

'use client'

// Edits a list of comprehension questions. Used by the template edit dialog and
// the risk assessment page. Nothing is saved here.
import { Loader2, Plus, Sparkles, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { ComprehensionQuestion } from '@/types/comprehension-question'

import type { Dispatch, SetStateAction } from 'react'

interface ComprehensionQuestionsEditorProps {
  readonly questions: ComprehensionQuestion[]
  readonly onChange: Dispatch<SetStateAction<ComprehensionQuestion[]>>
  readonly onGenerate: () => void
  readonly generating: boolean
  readonly generateLabel?: string
  readonly generateDisabled?: boolean
  readonly disabled?: boolean
}

export function ComprehensionQuestionsEditor({
  questions,
  onChange,
  onGenerate,
  generating,
  generateLabel = 'Generate with AI',
  generateDisabled = false,
  disabled = false
}: ComprehensionQuestionsEditorProps) {
  function addQuestion() {
    onChange((prev) => [
      ...prev,
      { id: crypto.randomUUID(), question: '', options: ['', ''], answer: '' }
    ])
  }

  function updateQuestion(
    id: string,
    change: (q: ComprehensionQuestion) => Partial<ComprehensionQuestion>
  ) {
    onChange((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...change(q) } : q))
    )
  }

  function updateOption(id: string, index: number, value: string) {
    updateQuestion(id, (q) => ({
      options: q.options.map((o, i) => (i === index ? value : o)),
      // If the correct option's text changes, the answer follows it
      answer: q.answer === q.options[index] ? value : q.answer
    }))
  }

  function removeOption(id: string, index: number) {
    updateQuestion(id, (q) => ({
      options: q.options.filter((_, i) => i !== index),
      answer: q.answer === q.options[index] ? '' : q.answer
    }))
  }

  return (
    <div className='grid gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div>
          <Label>Comprehension Questions</Label>
          <p className='text-xs text-muted-foreground mt-0.5'>
            Customers must answer these correctly before signing.
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={onGenerate}
            disabled={disabled || generating || generateDisabled}
          >
            {generating ? (
              <Loader2 className='mr-1 h-3 w-3 animate-spin' />
            ) : (
              <Sparkles className='mr-1 h-3 w-3' />
            )}
            {generateLabel}
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={addQuestion}
            disabled={disabled}
          >
            <Plus className='mr-1 h-3 w-3' />
            Add Question
          </Button>
        </div>
      </div>

      {questions.length === 0 && (
        <p className='text-sm text-muted-foreground'>
          No comprehension questions. Add questions customers must answer
          correctly before they can sign off.
        </p>
      )}

      {questions.map((q, index) => (
        <div key={q.id} className='rounded-md border p-3 grid gap-3'>
          <div className='flex items-center justify-between'>
            <span className='text-sm font-medium text-muted-foreground'>
              Question {index + 1}
            </span>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              aria-label={`Remove question ${index + 1}`}
              onClick={() =>
                onChange((prev) => prev.filter((item) => item.id !== q.id))
              }
              disabled={disabled}
            >
              <Trash2 className='h-3 w-3' />
            </Button>
          </div>

          <div className='grid gap-2'>
            <Label htmlFor={`question-${q.id}`}>Question</Label>
            <Input
              id={`question-${q.id}`}
              value={q.question}
              onChange={(e) =>
                updateQuestion(q.id, () => ({ question: e.target.value }))
              }
              placeholder='e.g. What should you do if you discover a fire?'
              disabled={disabled}
            />
          </div>

          <div className='grid gap-2'>
            <div className='flex items-center justify-between gap-2'>
              <Label>
                Answer Options{' '}
                <span className='text-muted-foreground font-normal'>
                  — select the correct one
                </span>
              </Label>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                onClick={() =>
                  updateQuestion(q.id, (item) => ({
                    options: [...item.options, '']
                  }))
                }
                disabled={disabled}
              >
                <Plus className='mr-1 h-3 w-3' />
                Add Option
              </Button>
            </div>
            <RadioGroup
              value={q.answer}
              onValueChange={(value) =>
                updateQuestion(q.id, () => ({ answer: value }))
              }
              disabled={disabled}
            >
              {q.options.map((option, optIdx) => (
                <div key={optIdx} className='flex items-center gap-2'>
                  <RadioGroupItem
                    value={option}
                    id={`opt-${q.id}-${optIdx}`}
                    aria-label={`Option ${optIdx + 1} is correct`}
                    disabled={!option.trim() || disabled}
                  />
                  <Input
                    value={option}
                    aria-label={`Option ${optIdx + 1}`}
                    onChange={(e) => updateOption(q.id, optIdx, e.target.value)}
                    placeholder={`Option ${optIdx + 1}`}
                    disabled={disabled}
                    className='flex-1 h-8 text-sm'
                  />
                  {q.options.length > 2 && (
                    <Button
                      type='button'
                      variant='ghost'
                      size='sm'
                      aria-label={`Remove option ${optIdx + 1}`}
                      onClick={() => removeOption(q.id, optIdx)}
                      disabled={disabled}
                    >
                      <Trash2 className='h-3 w-3' />
                    </Button>
                  )}
                </div>
              ))}
            </RadioGroup>
            <p className='text-xs text-muted-foreground'>
              The selected option is the correct answer — not shown to
              customers.
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

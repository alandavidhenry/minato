'use client'

// The text being edited on the risk assessment page, and saving it
import { useState } from 'react'

import { toast } from '@/components/ui/use-toast'
import type { CompanyRiskAssessment } from '@/lib/company-risk-assessments'

import { getQuestionsError } from './question-validation'

export type SaveOutcome =
  { ok: true; updatedAt: string } | { ok: false; conflict: boolean }

export function useRiskAssessmentDraft(
  ra: Pick<CompanyRiskAssessment, 'id' | 'latest' | 'updatedAt'>
) {
  const [title, setTitle] = useState(ra.latest.title)
  const [content, setContent] = useState(ra.latest.content)
  const [questions, setQuestions] = useState(ra.latest.questions ?? [])
  const [saved, setSaved] = useState(() => ({
    text: JSON.stringify([ra.latest.title, ra.latest.content]),
    questions: JSON.stringify(ra.latest.questions ?? [])
  }))
  const [updatedAt, setUpdatedAt] = useState(ra.updatedAt)
  const [saving, setSaving] = useState(false)

  const text = JSON.stringify([title, content])
  const textDirty = text !== saved.text
  const isDirty = textDirty || JSON.stringify(questions) !== saved.questions

  async function save(): Promise<SaveOutcome> {
    const questionsError = getQuestionsError(questions)
    if (questionsError) return failed(questionsError)

    const sent = { text, questions: JSON.stringify(questions) }
    setSaving(true)
    try {
      const res = await fetch(`/api/customer/admin/risk-assessments/${ra.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, questions, updatedAt })
      })
      const body = await res.json().catch(() => ({}))
      // A conflict is explained on the page, which keeps the text
      if (res.status === 409) return { ok: false, conflict: true }
      if (!res.ok) return failed(body.error ?? 'Please try again.')
      setSaved(sent)
      setUpdatedAt(body.updatedAt)
      return { ok: true, updatedAt: body.updatedAt }
    } catch {
      return failed('Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  function failed(description: string): SaveOutcome {
    toast({ title: 'Could not save', description, variant: 'destructive' })
    return { ok: false, conflict: false }
  }

  return {
    title,
    setTitle,
    content,
    setContent,
    questions,
    setQuestions,
    updatedAt,
    saving,
    isDirty,
    textDirty,
    save
  }
}

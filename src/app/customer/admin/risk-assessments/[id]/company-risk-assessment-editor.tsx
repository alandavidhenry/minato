'use client'

// Loads one of the company's risk assessments. Reloading remounts the page
// below, so it never mixes old edits with newly loaded text.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import type { AiDraftDetails } from '@/components/risk-assessment/ai-draft-notice'
import type { CompanyRiskAssessment } from '@/lib/company-risk-assessments'

import { RiskAssessmentWorkspace } from './risk-assessment-workspace'

export function CompanyRiskAssessmentEditor({
  templateId
}: {
  readonly templateId: string
}) {
  const [loaded, setLoaded] = useState<{
    ra: CompanyRiskAssessment
    aiDraft: AiDraftDetails | null
    key: number
  } | null>(null)
  const [missing, setMissing] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/customer/admin/risk-assessments/${templateId}`
      )
      if (!res.ok) throw new Error('Not found')
      const { riskAssessment, aiDraft } = await res.json()
      setLoaded((current) => ({
        ra: riskAssessment,
        aiDraft: aiDraft ?? null,
        key: (current?.key ?? 0) + 1
      }))
    } catch {
      setMissing(true)
    }
  }, [templateId])

  useEffect(() => {
    load()
  }, [load])

  if (missing) {
    return (
      <div className='space-y-2'>
        <p className='text-sm'>This risk assessment could not be loaded.</p>
        <Link
          href='/customer/admin/risk-assessments'
          className='text-sm underline'
        >
          Back to risk assessments
        </Link>
      </div>
    )
  }

  if (!loaded) {
    return <p className='text-sm text-muted-foreground'>Loading…</p>
  }

  return (
    <RiskAssessmentWorkspace
      key={loaded.key}
      ra={loaded.ra}
      aiDraft={loaded.aiDraft}
      reload={load}
    />
  )
}

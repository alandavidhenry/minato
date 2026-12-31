'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { PageHeader } from '@/components/page-header'
import { RiskAssessmentEditor } from '@/components/risk-assessment/risk-assessment-editor'
import type { DocumentTemplateData } from '@/lib/document-templates'

export function CompanyRiskAssessmentEditor({
  templateId
}: {
  readonly templateId: string
}) {
  const [template, setTemplate] = useState<DocumentTemplateData | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')

  useEffect(() => {
    fetch(`/api/customer/admin/templates/${templateId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Not found')
        const { template: loaded } = await res.json()
        if (loaded.sourceType !== 'risk-assessment' || !loaded.riskAssessment) {
          setState('missing')
          return
        }
        setTemplate(loaded)
        setState('ready')
      })
      .catch(() => setState('missing'))
  }, [templateId])

  if (state === 'loading') {
    return <p className='text-sm text-muted-foreground'>Loading…</p>
  }

  if (state === 'missing' || !template?.riskAssessment) {
    return (
      <div className='space-y-2'>
        <p className='text-sm'>This risk assessment could not be found.</p>
        <Link
          href='/customer/admin/risk-assessments'
          className='text-sm underline'
        >
          Back to risk assessments
        </Link>
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      <PageHeader
        title={template.title}
        description='Rate each hazard on the 5×5 matrix and edit the text. Save when you are done.'
        backHref='/customer/admin/risk-assessments'
        backLabel='Risk assessments'
      />
      <RiskAssessmentEditor
        key={template.id}
        templateId={template.id}
        initialTitle={template.title}
        initialContent={template.riskAssessment}
      />
    </div>
  )
}

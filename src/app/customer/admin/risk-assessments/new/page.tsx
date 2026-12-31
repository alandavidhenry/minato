// Describe an activity and have AI draft its risk assessment
import { PageHeader } from '@/components/page-header'
import { AiDraftForm } from '@/components/risk-assessment/ai-draft-form'

export default function NewAiRiskAssessmentPage() {
  return (
    <div className='max-w-2xl space-y-6'>
      <PageHeader
        title='Draft with AI'
        description='Describe the work. You check and rate the draft before anyone uses it.'
        backHref='/customer/admin/risk-assessments'
        backLabel='Risk assessments'
      />
      <AiDraftForm />
    </div>
  )
}

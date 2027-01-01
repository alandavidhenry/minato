// src/app/customer/admin/risk-assessments/[id]/page.tsx
import { CompanyRiskAssessmentEditor } from './company-risk-assessment-editor'

interface PageProps {
  readonly params: Promise<{ id: string }>
}

export default async function CompanyRiskAssessmentPage({ params }: PageProps) {
  const { id } = await params
  return <CompanyRiskAssessmentEditor templateId={id} />
}

import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getCompanyRiskAssessment } from '@/lib/company-risk-assessments'
import { getCompanyTemplate } from '@/lib/company-template-access'
import { getDocumentTemplateById } from '@/lib/document-templates'
import { markTemplateReviewed } from '@/lib/template-reviews'

// "Reviewed - no changes": a completed risk assessment ('ra:approve'), or
// another of the company's own templates (admins)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:approve')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const { id } = await params
    const template = await getDocumentTemplateById(id)

    if (
      template?.ownerCompanyId === companyId &&
      template.sourceType === 'risk-assessment'
    ) {
      const ra = await getCompanyRiskAssessment(id, companyId)
      if (ra?.status !== 'completed') {
        return NextResponse.json(
          { error: 'Complete this risk assessment before reviewing it.' },
          { status: 409 }
        )
      }
    } else if (!access.isCompanyAdmin) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    } else if (!(await getCompanyTemplate(id, access))) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    let note: string | undefined
    try {
      const body = await request.json()
      if (typeof body.note === 'string') note = body.note.trim() || undefined
    } catch {
      // no body is fine
    }

    const result = await markTemplateReviewed(id, {
      reviewedBy: access.user.id,
      note
    })
    if (!result) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error marking template reviewed:', error)
    return NextResponse.json(
      { error: 'Failed to mark template reviewed' },
      { status: 500 }
    )
  }
}

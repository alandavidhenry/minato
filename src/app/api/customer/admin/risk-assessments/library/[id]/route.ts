import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getDocumentTemplateById } from '@/lib/document-templates'

import { fail } from '../../validation'

// Preview of one approved library risk assessment
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response

  try {
    const { id } = await params
    const template = await getDocumentTemplateById(id)
    if (
      !template ||
      template.ownerCompanyId !== null ||
      template.approvalStatus !== 'approved' ||
      !template.riskAssessment
    ) {
      return fail('Risk assessment not found', 404)
    }
    return NextResponse.json({
      title: template.title,
      content: template.riskAssessment
    })
  } catch (error) {
    console.error('Error fetching library risk assessment:', error)
    return fail('Failed to fetch risk assessment', 500)
  }
}

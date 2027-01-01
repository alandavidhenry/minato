import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import {
  discardCompanyRiskAssessmentChanges,
  getCompanyRiskAssessment
} from '@/lib/company-risk-assessments'

import { fail, parseUpdatedAt, readBody } from '../../validation'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const { id } = await params
    const updatedAt = parseUpdatedAt((await readBody(request)).updatedAt)
    if (!updatedAt) return fail('Missing required field: updatedAt')

    if (!(await getCompanyRiskAssessment(id, companyId))) {
      return fail('Risk assessment not found', 404)
    }
    const result = await discardCompanyRiskAssessmentChanges(
      id,
      companyId,
      updatedAt
    )
    if (!result.ok) {
      return fail(
        'Someone else changed this risk assessment. Reload to see their changes.',
        409
      )
    }
    return NextResponse.json({ updatedAt: result.updatedAt })
  } catch (error) {
    console.error('Error discarding risk assessment changes:', error)
    return fail('Failed to discard changes', 500)
  }
}

import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { discardCompanyRiskAssessmentChanges } from '@/lib/company-risk-assessments'

import { failResult } from '../../results'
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

    const result = await discardCompanyRiskAssessmentChanges(
      id,
      companyId,
      updatedAt
    )
    if (!result.ok) return failResult(result)
    return NextResponse.json({ updatedAt: result.updatedAt })
  } catch (error) {
    console.error('Error discarding risk assessment changes:', error)
    return fail('Failed to discard changes', 500)
  }
}

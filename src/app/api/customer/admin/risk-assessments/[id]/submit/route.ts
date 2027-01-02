import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { submitCompanyRiskAssessment } from '@/lib/company-risk-assessments'
import { notifyApprovers } from '@/lib/second-approval'

import { failResult } from '../../results'
import { fail, parseChange, readBody } from '../../validation'

// The assessor sends it to a second person. Anyone who can edit may be the
// assessor, because someone else decides.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response
  const { companyId, user } = access
  if (access.isSupport) {
    return fail('Someone in the company must send this for approval.', 403)
  }

  try {
    const { id } = await params
    const change = parseChange(await readBody(request))
    if ('error' in change) return fail(change.error)

    const assessor = { id: user.id, name: user.name }
    const result = await submitCompanyRiskAssessment(id, companyId, {
      assessor,
      expectedUpdatedAt: change.updatedAt,
      changeReason: change.changeReason
    })
    if (!result.ok) return failResult(result)

    notifyApprovers(companyId, { id, title: result.title }, assessor)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error submitting risk assessment:', error)
    return fail('Failed to send for approval', 500)
  }
}

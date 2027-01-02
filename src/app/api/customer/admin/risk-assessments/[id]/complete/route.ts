import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { completeCompanyRiskAssessment } from '@/lib/company-risk-assessments'

import { reassignNewVersion } from '../../new-version'
import { failResult } from '../../results'
import { fail, parseChange, readBody } from '../../validation'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:approve')
  if (access.response) return access.response

  try {
    const { id } = await params
    const change = parseChange(await readBody(request))
    if ('error' in change) return fail(change.error)

    // The assessor is always the person signed in, never from the request
    const result = await completeCompanyRiskAssessment(id, access.companyId, {
      assessor: { id: access.user.id, name: access.user.name },
      ownsReview: !access.isSupport,
      expectedUpdatedAt: change.updatedAt,
      changeReason: change.changeReason
    })
    if (!result.ok) return failResult(result)

    return NextResponse.json({
      version: result.version,
      assignmentsCreated: await reassignNewVersion(id, result)
    })
  } catch (error) {
    console.error('Error completing risk assessment:', error)
    return fail('Failed to complete risk assessment', 500)
  }
}

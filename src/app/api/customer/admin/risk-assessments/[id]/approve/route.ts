import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { approveCompanyRiskAssessment } from '@/lib/company-risk-assessments'

import { reassignNewVersion } from '../../new-version'
import { failResult } from '../../results'
import { fail, parseUpdatedAt, readBody } from '../../validation'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:approve')
  if (access.response) return access.response
  // The second person must be one of the company's own
  if (access.isSupport) {
    return fail('Someone in the company must approve this.', 403)
  }

  try {
    const { id } = await params
    const updatedAt = parseUpdatedAt((await readBody(request)).updatedAt)
    if (!updatedAt) return fail('Missing required field: updatedAt')

    const result = await approveCompanyRiskAssessment(id, access.companyId, {
      approver: { id: access.user.id, name: access.user.name },
      expectedUpdatedAt: updatedAt
    })
    if (!result.ok) return failResult(result)

    return NextResponse.json({
      version: result.version,
      assignmentsCreated: await reassignNewVersion(id, result)
    })
  } catch (error) {
    console.error('Error approving risk assessment:', error)
    return fail('Failed to approve risk assessment', 500)
  }
}

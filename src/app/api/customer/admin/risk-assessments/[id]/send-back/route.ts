import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { returnCompanyRiskAssessment } from '@/lib/company-risk-assessments'
import { notifySentBack } from '@/lib/second-approval'

import { failResult } from '../../results'
import {
  fail,
  MAX_REASON_LENGTH,
  parseUpdatedAt,
  readBody
} from '../../validation'

// An approver sends it back with a comment. The person who submitted it takes
// it back without one, which needs no permission to approve.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response
  const { companyId, user } = access

  try {
    const { id } = await params
    const body = await readBody(request)
    const updatedAt = parseUpdatedAt(body.updatedAt)
    if (!updatedAt) return fail('Missing required field: updatedAt')
    const comment =
      typeof body.comment === 'string' ? body.comment.trim() || null : null
    if (comment && comment.length > MAX_REASON_LENGTH) {
      return fail(`Keep the comment to ${MAX_REASON_LENGTH} characters`)
    }
    if (comment && !access.permissions.includes('ra:approve')) {
      return fail('You cannot send this back.', 403)
    }

    const result = await returnCompanyRiskAssessment(id, companyId, {
      comment,
      by: { id: user.id, name: user.name },
      expectedUpdatedAt: updatedAt
    })
    if (!result.ok) return failResult(result)

    if (comment && result.submittedById !== user.id) {
      notifySentBack(
        companyId,
        { id, title: result.title },
        result.submittedById,
        { by: user.name, comment }
      )
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error sending back risk assessment:', error)
    return fail('Failed to send back risk assessment', 500)
  }
}

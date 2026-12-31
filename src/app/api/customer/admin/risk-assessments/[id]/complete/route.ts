import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { createAssignmentsForNewVersion } from '@/lib/assignments'
import { completeCompanyRiskAssessment } from '@/lib/company-risk-assessments'
import { notifyNewVersionAssignments } from '@/lib/version-notifications'

import { fail, parseUpdatedAt, readBody } from '../../validation'

const MAX_REASON_LENGTH = 1000

const FAILURES = {
  'not-found': ['Risk assessment not found', 404],
  conflict: [
    'Someone else changed this risk assessment. Reload to see their changes.',
    409
  ],
  'no-changes': ['There are no changes to complete.', 409],
  'missing-change-reason': ['A reason for the change is required', 400]
} as const

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:approve')
  if (access.response) return access.response

  try {
    const { id } = await params
    const body = await readBody(request)
    const updatedAt = parseUpdatedAt(body.updatedAt)
    if (!updatedAt) return fail('Missing required field: updatedAt')
    const changeReason =
      typeof body.changeReason === 'string'
        ? body.changeReason.trim()
        : undefined
    if (changeReason && changeReason.length > MAX_REASON_LENGTH) {
      return fail(`Keep the reason to ${MAX_REASON_LENGTH} characters`)
    }

    // The assessor is always the person signed in, never from the request
    const result = await completeCompanyRiskAssessment(id, access.companyId, {
      assessor: { id: access.user.id, name: access.user.name },
      ownsReview: !access.isSupport,
      expectedUpdatedAt: updatedAt,
      changeReason
    })

    if (!result.ok) {
      if (result.reason === 'incomplete') {
        return NextResponse.json(
          {
            error: 'This risk assessment is not complete yet.',
            issues: result.issues
          },
          { status: 422 }
        )
      }
      const [message, status] = FAILURES[result.reason]
      return fail(message, status)
    }

    let assignmentsCreated = 0
    if (result.isNewVersion) {
      const assignments = await createAssignmentsForNewVersion(
        id,
        result.version
      )
      assignmentsCreated = assignments.length
      notifyNewVersionAssignments(assignments, result.title)
    }

    return NextResponse.json({ version: result.version, assignmentsCreated })
  } catch (error) {
    console.error('Error completing risk assessment:', error)
    return fail('Failed to complete risk assessment', 500)
  }
}

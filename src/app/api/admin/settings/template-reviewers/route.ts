import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import {
  areStaffAdmins,
  listReviewerCandidates,
  setTemplateReviewerIds
} from '@/lib/template-approvals'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const candidates = await listReviewerCandidates()
    return NextResponse.json({ candidates })
  } catch (error) {
    console.error('Error fetching reviewer candidates:', error)
    return NextResponse.json(
      { error: 'Failed to fetch reviewer candidates' },
      { status: 500 }
    )
  }
}

// Replaces the set of staff admins who can be picked as template reviewers.
export async function PATCH(request: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  const body = await request.json().catch(() => null)
  const reviewerIds = body?.reviewerIds
  if (
    !Array.isArray(reviewerIds) ||
    !reviewerIds.every((id) => typeof id === 'string')
  ) {
    return NextResponse.json(
      { error: 'reviewerIds must be an array of user ids' },
      { status: 400 }
    )
  }

  if (reviewerIds.length > 0 && !(await areStaffAdmins(reviewerIds))) {
    return NextResponse.json(
      { error: 'Only staff admins can be template reviewers' },
      { status: 400 }
    )
  }

  const ok = await setTemplateReviewerIds(reviewerIds)
  if (!ok)
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 })
  return NextResponse.json({ success: true })
}

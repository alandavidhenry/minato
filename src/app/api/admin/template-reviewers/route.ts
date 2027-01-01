import { NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { listTemplateReviewers } from '@/lib/template-approvals'

// Reviewers an admin can select when creating or versioning a tenant template.
export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const reviewers = await listTemplateReviewers()
    return NextResponse.json({ reviewers })
  } catch (error) {
    console.error('Error fetching template reviewers:', error)
    return NextResponse.json(
      { error: 'Failed to fetch template reviewers' },
      { status: 500 }
    )
  }
}

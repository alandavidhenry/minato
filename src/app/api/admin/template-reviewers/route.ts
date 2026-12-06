import { NextResponse } from 'next/server'

import { getServerSession } from '@/lib/session'
import { listTemplateReviewers } from '@/lib/template-approvals'
import { ADMIN_ROLES } from '@/types/rbac'

// Reviewers an admin can select when creating or versioning a tenant template.
export async function GET() {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []
  if (!roles.some((r) => ADMIN_ROLES.includes(r))) {
    return NextResponse.json(
      { error: 'Unauthorized. Admin access required.' },
      { status: 403 }
    )
  }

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

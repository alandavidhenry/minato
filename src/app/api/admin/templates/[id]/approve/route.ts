import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'

import { authOptions } from '@/lib/auth'
import { getDocumentTemplateById } from '@/lib/document-templates'
import {
  approveTemplateChange,
  notifyNewVersionAssignments
} from '@/lib/template-approvals'
import { ADMIN_ROLES } from '@/types/rbac'
import type { TemplateApprovalFailure } from '@/types/template-approval'

const FAILURE_RESPONSES: Record<
  TemplateApprovalFailure,
  { status: number; error: string }
> = {
  'not-found': { status: 404, error: 'Template not found' },
  'not-pending': {
    status: 409,
    error: 'There is nothing awaiting review on this template'
  },
  'not-reviewer': {
    status: 403,
    error: 'Only a reviewer selected for this change can approve it'
  },
  'self-approval': {
    status: 403,
    error: 'You cannot approve a change you requested'
  },
  'publish-failed': {
    status: 500,
    error: 'Failed to publish the approved version'
  }
}

// Approves the change awaiting review on a tenant-library template. The first
// selected reviewer to approve completes it (GitHub-style).
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const roles = session?.user?.roles ?? []
  if (!session?.user?.id || !roles.some((r) => ADMIN_ROLES.includes(r))) {
    return NextResponse.json(
      { error: 'Unauthorized. Admin access required.' },
      { status: 403 }
    )
  }

  try {
    const { id } = await params
    const result = await approveTemplateChange(id, session.user.id)

    if (!result.ok) {
      const failure = FAILURE_RESPONSES[result.reason]
      return NextResponse.json(
        { error: failure.error },
        { status: failure.status }
      )
    }

    if (result.assignments.length > 0) {
      const template = await getDocumentTemplateById(id)
      notifyNewVersionAssignments(
        template?.title ?? '',
        result.assignments
      ).catch((err: unknown) => {
        console.error('Version approval notification error:', err)
      })
    }

    return NextResponse.json({
      approved: true,
      kind: result.kind,
      newVersion: result.newVersion,
      assignmentsCreated: result.assignments.length
    })
  } catch (error) {
    console.error('Error approving template change:', error)
    return NextResponse.json(
      { error: 'Failed to approve template change' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'

import { authOptions } from '@/lib/auth'
import { getDocumentTemplateById } from '@/lib/document-templates'
import {
  areEligibleReviewers,
  submitVersionChange
} from '@/lib/template-approvals'
import { ADMIN_ROLES } from '@/types/rbac'
import type { TemplateVersionChangePayload } from '@/types/template-approval'

// Content fields a version change may carry; anything else in the body is ignored.
const VERSION_UPDATE_KEYS = [
  'title',
  'description',
  'blobPath',
  'category',
  'formSchema',
  'questions',
  'sourceDocBlobPath',
  'sourceDocOriginalBlobPath',
  'sourceDocFileName'
] as const

async function getAdminSession() {
  const session = await getServerSession(authOptions)
  const roles = session?.user?.roles ?? []
  if (!roles.some((r) => ADMIN_ROLES.includes(r))) return null
  return session
}

// Tenant-library versions are not published directly: the change is queued
// for a reviewer's approval, and POST .../approve publishes it.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession()
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized. Admin access required.' },
      { status: 403 }
    )
  }

  try {
    const { id } = await params

    const existing = await getDocumentTemplateById(id)
    if (!existing) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }
    if (existing.approvalStatus === 'pending-review') {
      return NextResponse.json(
        { error: 'This template already has a change awaiting review' },
        { status: 409 }
      )
    }

    // Parse optional content updates (body may be empty)
    let body: Record<string, unknown> = {}
    try {
      body = await request.json()
    } catch {
      // no body is fine
    }

    const changeReason =
      typeof body.changeReason === 'string' ? body.changeReason.trim() : ''
    if (!changeReason) {
      return NextResponse.json(
        { error: 'A reason for the change is required' },
        { status: 400 }
      )
    }

    const reviewerIds = body.reviewerIds
    if (
      !Array.isArray(reviewerIds) ||
      reviewerIds.length === 0 ||
      !reviewerIds.every((rid) => typeof rid === 'string')
    ) {
      return NextResponse.json(
        { error: 'Select at least one reviewer for this change' },
        { status: 400 }
      )
    }
    if (!(await areEligibleReviewers(reviewerIds))) {
      return NextResponse.json(
        {
          error:
            'Selected reviewers are not eligible. Choose from the reviewers set in Settings.'
        },
        { status: 400 }
      )
    }

    const updates: Record<string, unknown> = {}
    for (const key of VERSION_UPDATE_KEYS) {
      if (key in body) updates[key] = body[key]
    }
    const payload: TemplateVersionChangePayload = { changeReason, updates }

    const outcome = await submitVersionChange({
      templateId: id,
      payload,
      reviewerIds,
      requestedById: session.user.id
    })

    if (outcome === 'not-found') {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }
    if (outcome === 'already-pending') {
      return NextResponse.json(
        { error: 'This template already has a change awaiting review' },
        { status: 409 }
      )
    }
    if (outcome !== 'submitted') {
      return NextResponse.json(
        { error: 'Failed to submit new version for review' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        pendingApproval: true,
        previousVersion: existing.version,
        template: { ...existing, approvalStatus: 'pending-review' }
      },
      { status: 202 }
    )
  } catch (error) {
    console.error('Error submitting new template version:', error)
    return NextResponse.json(
      { error: 'Failed to submit new template version' },
      { status: 500 }
    )
  }
}

// src/app/api/admin/templates/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'

import { authOptions } from '@/lib/auth'
import {
  createDocumentTemplate,
  getAllDocumentTemplates
} from '@/lib/document-templates'
import { isValidReviewPeriod } from '@/lib/review-dates'
import { areEligibleReviewers } from '@/lib/template-approvals'
import { ADMIN_ROLES } from '@/types/rbac'

async function checkAdminPermission() {
  const session = await getServerSession(authOptions)
  const roles = session?.user?.roles ?? []
  return roles.some((r) => ADMIN_ROLES.includes(r))
}

async function getSessionUserId() {
  const session = await getServerSession(authOptions)
  return session?.user?.id
}

export async function GET() {
  if (!(await checkAdminPermission())) {
    return NextResponse.json(
      { error: 'Unauthorized. Admin access required.' },
      { status: 403 }
    )
  }

  try {
    const templates = await getAllDocumentTemplates()
    return NextResponse.json({ templates })
  } catch (error) {
    console.error('Error fetching templates:', error)
    return NextResponse.json(
      { error: 'Failed to fetch templates' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  if (!(await checkAdminPermission())) {
    return NextResponse.json(
      { error: 'Unauthorized. Admin access required.' },
      { status: 403 }
    )
  }

  try {
    const {
      title,
      description,
      blobPath,
      tenantId,
      category,
      sourceType,
      uploadMode,
      sourceDocBlobPath,
      sourceDocOriginalBlobPath,
      sourceDocFileName,
      reviewPeriodMonths,
      reviewerIds
    } = await request.json()

    if (!title) {
      return NextResponse.json(
        { error: 'Missing required field: title' },
        { status: 400 }
      )
    }

    // Tenant library templates need a reviewer before they can be assigned
    const requestedById = await getSessionUserId()
    if (
      !Array.isArray(reviewerIds) ||
      reviewerIds.length === 0 ||
      !reviewerIds.every((id) => typeof id === 'string')
    ) {
      return NextResponse.json(
        { error: 'Select at least one reviewer for this template' },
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

    if (
      reviewPeriodMonths !== undefined &&
      !isValidReviewPeriod(reviewPeriodMonths)
    ) {
      return NextResponse.json(
        { error: 'reviewPeriodMonths must be a whole number of months, 1-120' },
        { status: 400 }
      )
    }

    const template = await createDocumentTemplate({
      title,
      description,
      blobPath,
      tenantId,
      category,
      sourceType,
      uploadMode,
      sourceDocBlobPath,
      sourceDocOriginalBlobPath,
      sourceDocFileName,
      reviewPeriodMonths,
      // The creator owns the review by default
      reviewOwnerId: requestedById,
      reviewerIds,
      requestedById: requestedById ?? undefined
    })

    if (!template) {
      return NextResponse.json(
        { error: 'Failed to create template' },
        { status: 500 }
      )
    }

    return NextResponse.json({ template })
  } catch (error) {
    console.error('Error creating template:', error)
    return NextResponse.json(
      { error: 'Failed to create template' },
      { status: 500 }
    )
  }
}

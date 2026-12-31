import { NextRequest, NextResponse } from 'next/server'

import {
  deleteDocumentTemplate,
  getDocumentTemplateById,
  updateDocumentTemplate
} from '@/lib/document-templates'
import { isAllowedTemplateBlobPath } from '@/lib/file-access'
import { isValidReviewPeriod } from '@/lib/review-dates'
import { isRiskAssessmentContent } from '@/lib/risk-matrix'
import { getServerSession } from '@/lib/session'
import { getUserById } from '@/lib/user-database'
import { UserRole } from '@/types/rbac'

async function getOwnedTemplateOrResponse(id: string, companyId: string) {
  const template = await getDocumentTemplateById(id)
  if (!template || template.ownerCompanyId !== companyId) {
    return {
      template: null,
      response: NextResponse.json(
        { error: 'Template not found' },
        { status: 404 }
      )
    }
  }
  return { template, response: null }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!roles.includes(UserRole.CUSTOMER_ADMIN)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
  }

  const companyId = session?.user?.customerCompanyId
  if (!companyId) {
    return NextResponse.json({ error: 'No company assigned.' }, { status: 403 })
  }

  try {
    const { id } = await params
    const { template, response } = await getOwnedTemplateOrResponse(
      id,
      companyId
    )
    if (response) return response

    return NextResponse.json({ template })
  } catch (error) {
    console.error('Error fetching company template:', error)
    return NextResponse.json(
      { error: 'Failed to fetch template' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!roles.includes(UserRole.CUSTOMER_ADMIN)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
  }

  const companyId = session?.user?.customerCompanyId
  if (!companyId) {
    return NextResponse.json({ error: 'No company assigned.' }, { status: 403 })
  }

  try {
    const { id } = await params
    const { template, response } = await getOwnedTemplateOrResponse(
      id,
      companyId
    )
    if (response) return response

    const updates = await request.json()

    const pathFields = [
      'sourceDocBlobPath',
      'sourceDocOriginalBlobPath',
      'blobPath'
    ] as const
    const pathsAllowed = pathFields.every((field) =>
      isAllowedTemplateBlobPath(updates[field], {
        companyId,
        current: template[field]
      })
    )
    if (!pathsAllowed) {
      return NextResponse.json(
        { error: 'Invalid document path' },
        { status: 400 }
      )
    }

    if (
      updates.reviewPeriodMonths !== undefined &&
      !isValidReviewPeriod(updates.reviewPeriodMonths)
    ) {
      return NextResponse.json(
        { error: 'reviewPeriodMonths must be a whole number of months, 1-120' },
        { status: 400 }
      )
    }
    if (
      updates.reviewDueAt !== undefined &&
      Number.isNaN(new Date(updates.reviewDueAt).getTime())
    ) {
      return NextResponse.json(
        { error: 'reviewDueAt must be a valid date' },
        { status: 400 }
      )
    }
    // Risk assessment content is checked on save, and its review period also
    // becomes the column that drives the review reminders
    if (updates.riskAssessment !== undefined) {
      const content = updates.riskAssessment
      if (
        template?.sourceType !== 'risk-assessment' ||
        !isRiskAssessmentContent(content)
      ) {
        return NextResponse.json(
          { error: 'Invalid risk assessment content' },
          { status: 400 }
        )
      }
      if (content.reviewPeriodMonths != null) {
        if (!isValidReviewPeriod(content.reviewPeriodMonths)) {
          return NextResponse.json(
            {
              error:
                'reviewPeriodMonths must be a whole number of months, 1-120'
            },
            { status: 400 }
          )
        }
        updates.reviewPeriodMonths = content.reviewPeriodMonths
      }
    }
    // The review owner receives the reminder emails, so it must be one of this
    // company's own admins (or null for no owner)
    if (updates.reviewOwnerId) {
      const owner = await getUserById(String(updates.reviewOwnerId))
      if (
        !owner ||
        owner.customerCompanyId !== companyId ||
        owner.role !== UserRole.CUSTOMER_ADMIN
      ) {
        return NextResponse.json(
          { error: 'Review owner must be an admin of your company' },
          { status: 400 }
        )
      }
    }

    const success = await updateDocumentTemplate(
      id,
      updates,
      session?.user?.id ?? null
    )

    if (!success) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error updating company template:', error)
    return NextResponse.json(
      { error: 'Failed to update template' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!roles.includes(UserRole.CUSTOMER_ADMIN)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
  }

  const companyId = session?.user?.customerCompanyId
  if (!companyId) {
    return NextResponse.json({ error: 'No company assigned.' }, { status: 403 })
  }

  try {
    const { id } = await params
    const { response } = await getOwnedTemplateOrResponse(id, companyId)
    if (response) return response

    const success = await deleteDocumentTemplate(id)

    if (!success) {
      return NextResponse.json(
        { error: 'Cannot delete template with existing assignments' },
        { status: 409 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting company template:', error)
    return NextResponse.json(
      { error: 'Failed to delete template' },
      { status: 500 }
    )
  }
}

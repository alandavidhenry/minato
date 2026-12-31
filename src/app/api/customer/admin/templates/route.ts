import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import {
  createDocumentTemplate,
  getDocumentTemplatesByOwnerCompany
} from '@/lib/document-templates'
import { isAllowedTemplateBlobPath } from '@/lib/file-access'
import { isValidReviewPeriod } from '@/lib/review-dates'

export async function GET() {
  const access = await requireCompany('admin')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const templates = await getDocumentTemplatesByOwnerCompany(companyId)
    return NextResponse.json({ templates })
  } catch (error) {
    console.error('Error fetching company templates:', error)
    return NextResponse.json(
      { error: 'Failed to fetch templates' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const access = await requireCompany('admin')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const {
      title,
      description,
      category,
      sourceType,
      uploadMode,
      sourceDocBlobPath,
      sourceDocOriginalBlobPath,
      sourceDocFileName,
      reviewPeriodMonths
    } = await request.json()

    if (!title) {
      return NextResponse.json(
        { error: 'Missing required field: title' },
        { status: 400 }
      )
    }

    // Risk assessments are created through the risk-assessments route
    if (
      sourceType !== undefined &&
      sourceType !== 'form' &&
      sourceType !== 'upload'
    ) {
      return NextResponse.json(
        { error: 'Invalid template type' },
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

    const paths = [sourceDocBlobPath, sourceDocOriginalBlobPath]
    if (!paths.every((p) => isAllowedTemplateBlobPath(p, { companyId }))) {
      return NextResponse.json(
        { error: 'Invalid document path' },
        { status: 400 }
      )
    }

    const template = await createDocumentTemplate({
      title,
      description,
      ownerCompanyId: companyId,
      category,
      sourceType,
      uploadMode,
      sourceDocBlobPath,
      sourceDocOriginalBlobPath,
      sourceDocFileName,
      reviewPeriodMonths,
      // The creator owns the review by default. Support is not a member of the
      // company, so leaves it unowned
      reviewOwnerId: access.isSupport ? undefined : access.user.id
    })

    if (!template) {
      return NextResponse.json(
        { error: 'Failed to create template' },
        { status: 500 }
      )
    }

    return NextResponse.json({ template })
  } catch (error) {
    console.error('Error creating company template:', error)
    return NextResponse.json(
      { error: 'Failed to create template' },
      { status: 500 }
    )
  }
}

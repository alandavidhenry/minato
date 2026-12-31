import { NextRequest, NextResponse } from 'next/server'

import {
  createDocumentTemplate,
  getDocumentTemplatesByOwnerCompany
} from '@/lib/document-templates'
import { isAllowedTemplateBlobPath } from '@/lib/file-access'
import { isValidReviewPeriod } from '@/lib/review-dates'
import { getServerSession } from '@/lib/session'
import { UserRole } from '@/types/rbac'

export async function GET() {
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
      // The creating company admin owns the review by default
      reviewOwnerId: session?.user?.id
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

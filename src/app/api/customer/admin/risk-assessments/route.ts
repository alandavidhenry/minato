import { NextRequest, NextResponse } from 'next/server'

import { getCustomerCompanyById } from '@/lib/customer-companies'
import {
  createDocumentTemplate,
  getAllDocumentTemplates,
  getDocumentTemplateById,
  getDocumentTemplatesByOwnerCompany
} from '@/lib/document-templates'
import { companyCopyContent } from '@/lib/risk-assessment-copy'
import { getServerSession } from '@/lib/session'
import { UserRole } from '@/types/rbac'

// Customer Admin only. Library RAs are listed for "Use for my company", and
// the company's own RAs are listed as its copies (plan 1.5).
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
    const [library, own] = await Promise.all([
      getAllDocumentTemplates(),
      getDocumentTemplatesByOwnerCompany(companyId)
    ])

    return NextResponse.json({
      library: library.filter(
        (t) =>
          t.sourceType === 'risk-assessment' && t.approvalStatus === 'approved'
      ),
      copies: own.filter((t) => t.sourceType === 'risk-assessment')
    })
  } catch (error) {
    console.error('Error fetching risk assessments:', error)
    return NextResponse.json(
      { error: 'Failed to fetch risk assessments' },
      { status: 500 }
    )
  }
}

// Creates the company's copy of an approved library RA ("Use for my company").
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
    const { libraryId } = await request.json()
    if (!libraryId || typeof libraryId !== 'string') {
      return NextResponse.json(
        { error: 'Missing required field: libraryId' },
        { status: 400 }
      )
    }

    const library = await getDocumentTemplateById(libraryId)
    if (
      !library ||
      library.ownerCompanyId !== null ||
      library.sourceType !== 'risk-assessment' ||
      library.approvalStatus !== 'approved' ||
      !library.riskAssessment
    ) {
      return NextResponse.json(
        { error: 'Risk assessment not found' },
        { status: 404 }
      )
    }

    const company = await getCustomerCompanyById(companyId)
    const content = companyCopyContent(
      library.riskAssessment,
      company?.name ?? ''
    )

    const template = await createDocumentTemplate({
      title: library.title,
      category: 'Risk Assessment',
      ownerCompanyId: companyId,
      sourceType: 'risk-assessment',
      riskAssessment: content,
      reviewPeriodMonths: content.reviewPeriodMonths ?? undefined,
      // The admin who makes the copy owns its review, as for other templates
      reviewOwnerId: session?.user?.id
    })

    if (!template) {
      return NextResponse.json(
        { error: 'Failed to create risk assessment' },
        { status: 500 }
      )
    }

    return NextResponse.json({ template })
  } catch (error) {
    console.error('Error creating company risk assessment:', error)
    return NextResponse.json(
      { error: 'Failed to create risk assessment' },
      { status: 500 }
    )
  }
}

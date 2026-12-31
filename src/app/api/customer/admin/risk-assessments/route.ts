import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import {
  countLibraryCopies,
  listCompanyRiskAssessments
} from '@/lib/company-risk-assessments'
import { getCustomerCompanyById } from '@/lib/customer-companies'
import {
  createDocumentTemplate,
  getDocumentTemplateById
} from '@/lib/document-templates'
import { getEntitlements } from '@/lib/entitlements'
import { companyCopyContent } from '@/lib/risk-assessment-copy'

import { fail, parseTitle, readBody } from './validation'

// The company's own risk assessments (plan 1.5)
export async function GET() {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response

  try {
    const copies = await listCompanyRiskAssessments(access.companyId)
    return NextResponse.json({ copies })
  } catch (error) {
    console.error('Error fetching risk assessments:', error)
    return fail('Failed to fetch risk assessments', 500)
  }
}

// { libraryId } copies an approved library RA. { title } starts a blank draft.
export async function POST(request: NextRequest) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const body = await readBody(request)
    const { libraryId } = body
    const blankTitle = parseTitle(body.title)

    let library = null
    if (libraryId) {
      library =
        typeof libraryId === 'string'
          ? await getDocumentTemplateById(libraryId)
          : null
      if (
        !library ||
        library.ownerCompanyId !== null ||
        library.sourceType !== 'risk-assessment' ||
        library.approvalStatus !== 'approved' ||
        !library.riskAssessment
      ) {
        return fail('Risk assessment not found', 404)
      }
    } else if (!blankTitle) {
      return fail('Missing required field: libraryId or title')
    }

    const company = await getCustomerCompanyById(companyId)
    const { libraryCopies } = getEntitlements(company?.plan)
    if (
      library &&
      libraryCopies !== null &&
      (await countLibraryCopies(companyId)) >= libraryCopies
    ) {
      return fail(
        `Your trial includes ${libraryCopies} library risk assessments. Contact Minato to add more.`,
        403
      )
    }

    const title = library ? library.title : blankTitle!
    const content = companyCopyContent(
      library?.riskAssessment ?? {
        processOrActivity: title,
        notices: [],
        hazards: []
      },
      company?.name ?? ''
    )

    const template = await createDocumentTemplate({
      title,
      category: 'Risk Assessment',
      ownerCompanyId: companyId,
      sourceType: 'risk-assessment',
      riskAssessment: content,
      copiedFromId: library?.id,
      reviewPeriodMonths: content.reviewPeriodMonths ?? undefined,
      // Whoever creates it owns its review, except support, who is not a
      // member of the company
      reviewOwnerId: access.isSupport ? undefined : access.user.id
    })

    if (!template) return fail('Failed to create risk assessment', 500)

    return NextResponse.json({ id: template.id })
  } catch (error) {
    console.error('Error creating company risk assessment:', error)
    return fail('Failed to create risk assessment', 500)
  }
}

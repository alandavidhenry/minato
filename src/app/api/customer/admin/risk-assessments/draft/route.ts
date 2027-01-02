import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { isAiDraftingConfigured } from '@/lib/ai-client'
import {
  failAiGeneration,
  finishAiGeneration,
  getAiAllowance,
  reserveAiGeneration
} from '@/lib/ai-usage'
import { getCustomerCompanyById } from '@/lib/customer-companies'
import { createDocumentTemplate } from '@/lib/document-templates'
import { parseBrief } from '@/lib/risk-assessment-draft'
import { generateRiskAssessment } from '@/lib/risk-assessment-generation'

// Drafting and checking take longer than an ordinary request
export const maxDuration = 300

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status })
}

// Whether drafting can be used, and how much of the month's allowance is left
export async function GET() {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response

  try {
    const allowance = await getAiAllowance(access.companyId, 'ra-draft')
    return NextResponse.json({
      available: isAiDraftingConfigured(),
      ...allowance
    })
  } catch (error) {
    console.error('Error reading AI allowance:', error)
    return fail('Failed to read your AI allowance', 500)
  }
}

// Creates an ordinary company draft. Nothing is rated or completed: a person
// does both in the editor.
export async function POST(request: NextRequest) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response
  const { companyId, user } = access

  const brief = parseBrief(await request.json().catch(() => null))
  if (!brief) return fail('Describe the activity to assess', 400)
  if (!isAiDraftingConfigured()) {
    return fail('Drafting with AI is not set up yet', 503)
  }

  let generationId: string | null = null
  try {
    const company = await getCustomerCompanyById(companyId)
    if (!company) return fail('Company not found', 404)

    const reservation = await reserveAiGeneration({
      companyId,
      userId: user.id,
      kind: 'ra-draft',
      request: brief
    })
    if (!reservation.ok) {
      return fail(
        `Your company has used all ${reservation.limit} AI drafts for this month`,
        429
      )
    }
    generationId = reservation.id

    const { title, content, review, ...draft } = await generateRiskAssessment(
      brief,
      { id: companyId, name: company.name }
    )
    const template = await createDocumentTemplate({
      title,
      category: 'Risk Assessment',
      ownerCompanyId: companyId,
      sourceType: 'risk-assessment',
      riskAssessment: content,
      reviewPeriodMonths: content.reviewPeriodMonths ?? undefined,
      reviewOwnerId: access.isSupport ? undefined : user.id
    })
    if (!template) throw new Error('The draft could not be saved')

    await finishAiGeneration(generationId, {
      model: draft.model,
      inputTokens: draft.inputTokens,
      outputTokens: draft.outputTokens,
      sourceIds: draft.sourceIds,
      result: { title, content, review },
      templateId: template.id
    })
    return NextResponse.json({ id: template.id }, { status: 201 })
  } catch (error) {
    console.error('Error drafting risk assessment:', error)
    if (generationId) await failAiGeneration(generationId)
    return fail('The draft could not be made. Please try again.', 502)
  }
}

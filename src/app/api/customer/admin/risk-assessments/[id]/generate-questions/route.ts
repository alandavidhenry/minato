// Suggests questions from the latest text. Nothing is saved: the person reviews
// them on the page and saves as usual.
import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getCompanyRiskAssessment } from '@/lib/company-risk-assessments'
import { suggestCompanyQuestions } from '@/lib/comprehension-question-generation'
import { getTemplateSourceText } from '@/lib/comprehension-question-source'
import { getDocumentTemplateById } from '@/lib/document-templates'

import { fail } from '../../validation'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response

  const { id } = await params
  const ra = await getCompanyRiskAssessment(id, access.companyId)
  const template = ra && (await getDocumentTemplateById(id))
  if (!ra || !template) return fail('Risk assessment not found', 404)

  let sourceText: string
  try {
    sourceText = await getTemplateSourceText({
      ...template,
      title: ra.latest.title,
      riskAssessment: ra.latest.content,
      questions: ra.latest.questions
    })
  } catch (error) {
    return fail(
      error instanceof Error
        ? error.message
        : 'Could not read this risk assessment to suggest questions from.'
    )
  }

  try {
    const questions = await suggestCompanyQuestions(sourceText, {
      companyId: access.companyId,
      userId: access.user.id
    })
    if (!questions) {
      return fail(
        'Your company has used all its question suggestions for this month. You can still write your own.',
        429
      )
    }
    return NextResponse.json({ questions })
  } catch (error) {
    console.error('Error generating comprehension questions:', error)
    return fail('Failed to generate comprehension questions.', 500)
  }
}

import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getAiDraftInfo } from '@/lib/ai-usage'
import {
  getCompanyRiskAssessment,
  saveCompanyRiskAssessment
} from '@/lib/company-risk-assessments'
import { deleteDocumentTemplate } from '@/lib/document-templates'

import { fail, parseText, parseUpdatedAt, readBody } from '../validation'

type Context = { params: Promise<{ id: string }> }

const NOT_FOUND = 'Risk assessment not found'
const CONFLICT =
  'Someone else changed this risk assessment. Reload to see their changes.'

export async function GET(_request: NextRequest, { params }: Context) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response

  try {
    const { id } = await params
    const riskAssessment = await getCompanyRiskAssessment(id, access.companyId)
    if (!riskAssessment) return fail(NOT_FOUND, 404)
    // Once a person has completed it, how it started no longer matters
    const aiDraft =
      riskAssessment.status === 'draft'
        ? await getAiDraftInfo(id, access.companyId)
        : null
    return NextResponse.json({ riskAssessment, aiDraft })
  } catch (error) {
    console.error('Error fetching company risk assessment:', error)
    return fail('Failed to fetch risk assessment', 500)
  }
}

export async function PUT(request: NextRequest, { params }: Context) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response

  try {
    const { id } = await params
    const body = await readBody(request)
    const text = parseText(body)
    if (text.error !== null) return fail(text.error)
    const updatedAt = parseUpdatedAt(body.updatedAt)
    if (!updatedAt) return fail('Missing required field: updatedAt')

    const { title, content, questions } = text
    const result = await saveCompanyRiskAssessment(
      id,
      access.companyId,
      { title, content, questions },
      updatedAt
    )
    if (!result.ok) {
      return result.reason === 'conflict'
        ? fail(CONFLICT, 409)
        : fail(NOT_FOUND, 404)
    }
    return NextResponse.json({ updatedAt: result.updatedAt })
  } catch (error) {
    console.error('Error saving company risk assessment:', error)
    return fail('Failed to save risk assessment', 500)
  }
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  const access = await requireCompany('ra:approve')
  if (access.response) return access.response

  try {
    const { id } = await params
    const own = await getCompanyRiskAssessment(id, access.companyId)
    if (!own) return fail(NOT_FOUND, 404)

    if (!(await deleteDocumentTemplate(id))) {
      return fail('Cannot delete a risk assessment with assignments', 409)
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting company risk assessment:', error)
    return fail('Failed to delete risk assessment', 500)
  }
}

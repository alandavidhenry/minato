import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getCompanyRiskAssessment } from '@/lib/company-risk-assessments'
import { buildContentDisposition } from '@/lib/content-disposition'
import { generateRiskAssessmentPDF } from '@/lib/pdf/risk-assessment-pdf'

import { fail } from '../../validation'

function pdfFileName(title: string): string {
  const safe = title
    .replace(/[\p{Cc}\\/:*?"<>|]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
  return `${safe || 'Risk assessment'}.pdf`
}

// The completed text, or the latest text while it is still a draft
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response

  try {
    const { id } = await params
    const ra = await getCompanyRiskAssessment(id, access.companyId)
    if (!ra) return fail('Risk assessment not found', 404)

    const text = ra.completed ?? ra.latest
    const pdf = await generateRiskAssessmentPDF({
      content: text.content,
      version: ra.completed ? ra.version : null,
      reviewDueAt: ra.reviewDueAt
    })

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': buildContentDisposition(
          'inline',
          pdfFileName(text.title)
        ),
        'Cache-Control': 'private, no-store'
      }
    })
  } catch (error) {
    console.error('Error generating risk assessment PDF:', error)
    return fail('Failed to create the PDF', 500)
  }
}

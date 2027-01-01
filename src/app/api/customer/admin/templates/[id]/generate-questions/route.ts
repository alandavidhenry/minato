// src/app/api/customer/admin/templates/[id]/generate-questions/route.ts
// Customer-admin equivalent of /api/admin/templates/[id]/generate-questions
// (P17 self-serve portal parity). Nothing is written to the database here -
// the company admin reviews/edits the suggestions in edit-template-dialog.tsx
// and only persists them via the existing Save/Publish flow.
import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getCompanyTemplate } from '@/lib/company-template-access'
import { suggestCompanyQuestions } from '@/lib/comprehension-question-generation'
import { getTemplateSourceText } from '@/lib/comprehension-question-source'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('admin')
  if (access.response) return access.response

  const { id } = await params
  const template = await getCompanyTemplate(id, access)

  if (!template) {
    return NextResponse.json({ error: 'Template not found' }, { status: 404 })
  }

  let sourceText: string
  try {
    sourceText = await getTemplateSourceText(template)
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Could not read this template to generate questions from.'
      },
      { status: 400 }
    )
  }

  try {
    const questions = await suggestCompanyQuestions(sourceText, {
      companyId: access.companyId,
      userId: access.user.id
    })
    if (!questions) {
      return NextResponse.json(
        {
          error:
            'Your company has used all its question suggestions for this month. You can still write your own.'
        },
        { status: 429 }
      )
    }
    return NextResponse.json({ questions })
  } catch (error) {
    console.error('Error generating comprehension questions:', error)
    return NextResponse.json(
      { error: 'Failed to generate comprehension questions.' },
      { status: 500 }
    )
  }
}

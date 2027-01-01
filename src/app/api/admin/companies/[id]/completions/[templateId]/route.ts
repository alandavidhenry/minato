// src/app/api/admin/companies/[id]/completions/[templateId]/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getTemplateCompletionSummaryForCompany } from '@/lib/completion-records'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; templateId: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id, templateId } = await params
    const summary = await getTemplateCompletionSummaryForCompany(id, templateId)
    if (!summary) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      )
    }
    return NextResponse.json({
      completions: summary.completedRecords,
      outstandingUsers: summary.outstandingUsers,
      templateTitle: summary.templateTitle,
      dueDate: summary.dueDate,
      isOverdue: summary.isOverdue
    })
  } catch (error) {
    console.error('Error fetching completions for template:', error)
    return NextResponse.json(
      { error: 'Failed to fetch completions' },
      { status: 500 }
    )
  }
}

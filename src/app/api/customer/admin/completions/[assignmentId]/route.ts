import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getAssignmentStatusSummary } from '@/lib/completion-records'
import prisma from '@/lib/prisma'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  const access = await requireCompany('completions:view')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const { assignmentId } = await params

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: { customerCompanyId: true }
    })

    if (!assignment || assignment.customerCompanyId !== companyId) {
      return NextResponse.json(
        { error: 'Assignment not found.' },
        { status: 404 }
      )
    }

    const raw = await getAssignmentStatusSummary(assignmentId)
    if (!raw) {
      return NextResponse.json(
        { error: 'Assignment not found.' },
        { status: 404 }
      )
    }

    // Replace blobPath with hasPdf — don't expose internal storage paths
    const safeRecords = raw.completedRecords.map((r) => ({
      id: r.id,
      signedAt: r.signedAt,
      hasPdf: r.blobPath !== null,
      validUntil: r.validUntil,
      validityStatus: r.validityStatus,
      signer: r.signer
    }))

    return NextResponse.json({
      summary: {
        templateTitle: raw.templateTitle,
        dueDate: raw.dueDate,
        isOverdue: raw.isOverdue,
        completedRecords: safeRecords,
        outstandingUsers: raw.outstandingUsers
      }
    })
  } catch (error) {
    console.error('Error fetching assignment status:', error)
    return NextResponse.json(
      { error: 'Failed to fetch assignment status.' },
      { status: 500 }
    )
  }
}

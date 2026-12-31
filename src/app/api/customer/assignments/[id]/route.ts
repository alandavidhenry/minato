// src/app/api/customer/assignments/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireSigner } from '@/lib/access'
import { getAssignmentWithTemplate } from '@/lib/assignments'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireSigner()
  if (access.response) return access.response
  const customerCompanyId = access.companyId

  try {
    const { id } = await params
    const assignment = await getAssignmentWithTemplate(id)

    // An individual assignment must also belong to the signed-in user
    if (
      !assignment ||
      assignment.customerCompanyId !== customerCompanyId ||
      (assignment.userId && assignment.userId !== access.user.id)
    ) {
      return NextResponse.json(
        { error: 'Assignment not found.' },
        { status: 404 }
      )
    }

    // templateVersion is sent back on signing, to prove what was read
    return NextResponse.json({
      assignment,
      templateVersion: assignment.template.version
    })
  } catch (error) {
    console.error('Error fetching assignment:', error)
    return NextResponse.json(
      { error: 'Failed to fetch assignment' },
      { status: 500 }
    )
  }
}

// src/app/api/customer/assignments/[id]/document/route.ts
// Returns a time-limited SAS URL for viewing/downloading an upload-based
// template's source document (P19). Used by the read-only and
// fill-and-return flows alike — both start with the assignee reading the
// shared source document before signing.
import { NextRequest, NextResponse } from 'next/server'

import { requireSigner } from '@/lib/access'
import { getAssignmentWithTemplate } from '@/lib/assignments'
import { generateSasToken } from '@/lib/storage'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireSigner()
  if (access.response) return access.response

  const customerCompanyId = access.companyId

  try {
    const { id: assignmentId } = await params
    const assignment = await getAssignmentWithTemplate(assignmentId)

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

    if (
      assignment.template.sourceType !== 'upload' ||
      !assignment.template.sourceDocBlobPath
    ) {
      return NextResponse.json(
        { error: 'No document is available for this assignment.' },
        { status: 404 }
      )
    }

    const url = await generateSasToken(
      process.env.AZURE_STORAGE_CONTAINER_NAME!,
      assignment.template.sourceDocBlobPath,
      {
        permissions: 'r',
        contentDisposition: `inline; filename="${assignment.template.sourceDocFileName ?? 'document.pdf'}"`
      }
    )

    return NextResponse.json({ url })
  } catch (error) {
    console.error('Error generating document view URL:', error)
    return NextResponse.json(
      { error: 'Failed to generate document view URL.' },
      { status: 500 }
    )
  }
}

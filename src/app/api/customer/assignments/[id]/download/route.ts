// src/app/api/customer/assignments/[id]/download/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireSigner } from '@/lib/access'
import { getAssignmentById } from '@/lib/assignments'
import { getDocumentTemplateById } from '@/lib/document-templates'
import { getFileManager } from '@/lib/file-system'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireSigner()
  if (access.response) return access.response

  const customerCompanyId = access.companyId

  try {
    const { id: assignmentId } = await params

    // Verify the assignment belongs to this company
    const assignment = await getAssignmentById(assignmentId)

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

    // Check the template has a file
    const template = await getDocumentTemplateById(assignment.templateId)

    if (!template?.blobPath) {
      return NextResponse.json(
        { error: 'No file is available for this document.' },
        { status: 404 }
      )
    }

    // Generate a time-limited SAS download URL
    const fileManager = getFileManager()
    const url = await fileManager.generateDownloadUrl(template.blobPath)

    if (!url) {
      return NextResponse.json(
        { error: 'Failed to generate download URL.' },
        { status: 500 }
      )
    }

    return NextResponse.json({ url })
  } catch (error) {
    console.error('Error generating download URL:', error)
    return NextResponse.json(
      { error: 'Failed to generate download URL.' },
      { status: 500 }
    )
  }
}

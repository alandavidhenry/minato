// src/app/api/admin/companies/[id]/assignments/[assignmentId]/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { deleteAssignment, getAssignmentById } from '@/lib/assignments'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; assignmentId: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { assignmentId } = await params

    const existing = await getAssignmentById(assignmentId)
    if (!existing) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      )
    }

    const success = await deleteAssignment(assignmentId)

    if (!success) {
      return NextResponse.json(
        { error: 'Cannot delete assignment with existing completions' },
        { status: 409 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting assignment:', error)
    return NextResponse.json(
      { error: 'Failed to delete assignment' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { deleteTestRun } from '@/lib/ai-test-runs'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id } = await params
    if (!(await deleteTestRun(id))) {
      return NextResponse.json({ error: 'Run not found' }, { status: 404 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting AI test run:', error)
    return NextResponse.json(
      { error: 'Failed to delete the run' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { markTemplateReviewed } from '@/lib/template-reviews'

// "Reviewed - no changes": restarts the review date and logs an audit entry
// without bumping the template version or triggering re-signing.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id } = await params

    let note: string | undefined
    try {
      const body = await request.json()
      if (typeof body.note === 'string') note = body.note.trim() || undefined
    } catch {
      // no body is fine
    }

    const result = await markTemplateReviewed(id, {
      reviewedBy: access.user.id,
      note
    })
    if (!result) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error marking template reviewed:', error)
    return NextResponse.json(
      { error: 'Failed to mark template reviewed' },
      { status: 500 }
    )
  }
}

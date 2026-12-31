// src/app/api/admin/completions/history/route.ts
import { NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getAllCompletionsForAdmin } from '@/lib/completion-records'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const completions = await getAllCompletionsForAdmin()
    return NextResponse.json({ completions })
  } catch (error) {
    console.error('Error fetching completions history:', error)
    return NextResponse.json(
      { error: 'Failed to fetch completions' },
      { status: 500 }
    )
  }
}

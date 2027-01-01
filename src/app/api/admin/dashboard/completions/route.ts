import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getRecentCompletionsForAdmin } from '@/lib/completion-records'

export async function GET(req: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  const rawLimit = Number.parseInt(
    req.nextUrl.searchParams.get('limit') ?? '5',
    10
  )
  const limit = Math.min(Number.isNaN(rawLimit) ? 5 : rawLimit, 20)

  try {
    const completions = await getRecentCompletionsForAdmin(limit)
    return NextResponse.json({ completions })
  } catch (error) {
    console.error('Error fetching recent completions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch recent completions' },
      { status: 500 }
    )
  }
}

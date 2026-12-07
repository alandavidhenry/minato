import { NextRequest, NextResponse } from 'next/server'

import { getRecentCompletionsForAdmin } from '@/lib/completion-records'
import { getServerSession } from '@/lib/session'
import { ADMIN_ROLES } from '@/types/rbac'

export async function GET(req: NextRequest) {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!roles.some((r) => ADMIN_ROLES.includes(r))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
  }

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

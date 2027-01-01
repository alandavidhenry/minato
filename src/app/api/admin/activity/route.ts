// src/app/api/admin/activity/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getActivityLogs } from '@/lib/activity-logger'

// GET: List all activity logs
export async function GET(request: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const params = request.nextUrl.searchParams
    const userId = params.get('userId') ?? undefined
    const companyId = params.get('companyId') ?? undefined
    const startDate = params.get('startDate') ?? undefined
    const endDate = params.get('endDate') ?? undefined
    const limitParam = params.get('limit')
    const limit = limitParam ? Number.parseInt(limitParam, 10) : undefined

    // Normalise date strings to full ISO timestamps for OData comparison
    const startIso = startDate ? `${startDate}T00:00:00.000Z` : undefined
    const endIso = endDate ? `${endDate}T23:59:59.999Z` : undefined

    let logs = await getActivityLogs({
      userId,
      companyId,
      startDate: startIso,
      endDate: endIso
    })

    if (limit && !Number.isNaN(limit) && limit > 0) {
      logs = logs.slice(0, limit)
    }

    return NextResponse.json({ logs })
  } catch (error) {
    console.error('Error fetching activity logs:', error)
    return NextResponse.json(
      { error: 'Failed to fetch activity logs' },
      { status: 500 }
    )
  }
}

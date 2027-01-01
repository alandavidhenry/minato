import { NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getDashboardKPIs } from '@/lib/dashboard'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const kpis = await getDashboardKPIs()
    return NextResponse.json(kpis)
  } catch (error) {
    console.error('Error fetching dashboard stats:', error)
    return NextResponse.json(
      { error: 'Failed to fetch dashboard stats' },
      { status: 500 }
    )
  }
}

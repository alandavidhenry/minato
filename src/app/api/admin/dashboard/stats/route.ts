import { NextResponse } from 'next/server'

import { getDashboardKPIs } from '@/lib/dashboard'
import { getServerSession } from '@/lib/session'
import { ADMIN_ROLES } from '@/types/rbac'

export async function GET() {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!roles.some((r) => ADMIN_ROLES.includes(r))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
  }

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

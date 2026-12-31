import { NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getComplianceKPIs } from '@/lib/compliance-kpis'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const kpis = await getComplianceKPIs()
    return NextResponse.json(kpis)
  } catch (error) {
    console.error('Error fetching compliance KPIs:', error)
    return NextResponse.json(
      { error: 'Failed to fetch compliance KPIs' },
      { status: 500 }
    )
  }
}

// src/app/api/admin/completions/route.ts
import { NextResponse } from 'next/server'

import { getCompaniesWithCompletions } from '@/lib/completion-records'
import { getServerSession } from '@/lib/session'
import { ADMIN_ROLES } from '@/types/rbac'

export async function GET() {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!roles.some((r) => ADMIN_ROLES.includes(r))) {
    return NextResponse.json(
      { error: 'Unauthorized. Admin access required.' },
      { status: 403 }
    )
  }

  try {
    const companies = await getCompaniesWithCompletions()
    return NextResponse.json({ companies })
  } catch (error) {
    console.error('Error fetching companies with completions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch completions' },
      { status: 500 }
    )
  }
}

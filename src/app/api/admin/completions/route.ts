// src/app/api/admin/completions/route.ts
import { NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getCompaniesWithCompletions } from '@/lib/completion-records'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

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

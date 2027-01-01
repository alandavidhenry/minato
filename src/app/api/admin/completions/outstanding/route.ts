// src/app/api/admin/completions/outstanding/route.ts
import { NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getOutstandingCompletions } from '@/lib/outstanding-completions'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const rows = await getOutstandingCompletions()
    return NextResponse.json({ rows })
  } catch (error) {
    console.error('Error fetching outstanding completions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch outstanding completions' },
      { status: 500 }
    )
  }
}

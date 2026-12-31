import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getCompletionGroupsByCompany } from '@/lib/completion-records'

export async function GET(_request: NextRequest) {
  const access = await requireCompany('completions:view')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const groups = await getCompletionGroupsByCompany(companyId)
    return NextResponse.json({ groups })
  } catch (error) {
    console.error('Error fetching team completion groups:', error)
    return NextResponse.json(
      { error: 'Failed to fetch completion groups.' },
      { status: 500 }
    )
  }
}

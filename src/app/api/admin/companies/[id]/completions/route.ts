// src/app/api/admin/companies/[id]/completions/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getCompletionGroupsByCompany } from '@/lib/completion-records'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id } = await params
    const groups = await getCompletionGroupsByCompany(id)
    return NextResponse.json({ groups })
  } catch (error) {
    console.error('Error fetching completion groups:', error)
    return NextResponse.json(
      { error: 'Failed to fetch completion groups' },
      { status: 500 }
    )
  }
}

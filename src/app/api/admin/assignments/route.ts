// src/app/api/admin/assignments/route.ts
import { NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getAllAssignmentsForAdmin } from '@/lib/assignments'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const assignments = await getAllAssignmentsForAdmin()
    return NextResponse.json({ assignments })
  } catch (error) {
    console.error('Error fetching all assignments:', error)
    return NextResponse.json(
      { error: 'Failed to fetch assignments' },
      { status: 500 }
    )
  }
}

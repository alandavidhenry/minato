// src/app/api/customer/assignments/route.ts
import { NextResponse } from 'next/server'

import { requireSigner } from '@/lib/access'
import { getAssignmentsForUser } from '@/lib/assignments'

export async function GET() {
  const access = await requireSigner()
  if (access.response) return access.response
  const customerCompanyId = access.companyId
  const userId = access.user.id
  const jobRole = access.user.jobRole ?? null

  try {
    const assignments = await getAssignmentsForUser(
      userId,
      customerCompanyId,
      jobRole
    )
    return NextResponse.json({ assignments })
  } catch (error) {
    console.error('Error fetching assignments:', error)
    return NextResponse.json(
      { error: 'Failed to fetch assignments' },
      { status: 500 }
    )
  }
}

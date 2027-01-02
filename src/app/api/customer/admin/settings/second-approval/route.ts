import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import {
  getSecondApproval,
  MIN_APPROVERS,
  setSecondApproval
} from '@/lib/second-approval'

// Whether a second person must approve this company's risk assessments
export async function GET() {
  const access = await requireCompany('admin')
  if (access.response) return access.response

  try {
    return NextResponse.json(await getSecondApproval(access.companyId))
  } catch (error) {
    console.error('Error reading second approval setting:', error)
    return NextResponse.json({ error: 'Failed to load' }, { status: 500 })
  }
}

// Body: { enabled: boolean }
export async function PATCH(request: NextRequest) {
  const access = await requireCompany('admin')
  if (access.response) return access.response

  const body = await request.json().catch(() => null)
  if (typeof body?.enabled !== 'boolean') {
    return NextResponse.json(
      { error: 'enabled must be true or false' },
      { status: 400 }
    )
  }

  try {
    if (!(await setSecondApproval(access.companyId, body.enabled))) {
      return NextResponse.json(
        {
          error: `You need at least ${MIN_APPROVERS} people who can complete risk assessments. Add one on the Users page first.`
        },
        { status: 409 }
      )
    }
    return NextResponse.json({ enabled: body.enabled })
  } catch (error) {
    console.error('Error saving second approval setting:', error)
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 })
  }
}

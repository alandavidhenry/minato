import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { isValidReviewPeriod } from '@/lib/review-dates'
import {
  getCompanyReviewPeriodMonths,
  getReviewPeriodMonthsForCompany,
  updateCompanyReviewPeriodMonths
} from '@/lib/user-database'

// The company's own default review period for its self-serve templates.
// `reviewPeriodMonths` is the company's override (null = inherits the
// organisation default); `effective` is what a new template would get.
export async function GET() {
  const access = await requireCompany('admin')
  if (access.response) return access.response
  const { companyId } = access

  const [reviewPeriodMonths, effective] = await Promise.all([
    getCompanyReviewPeriodMonths(companyId),
    getReviewPeriodMonthsForCompany(companyId)
  ])
  return NextResponse.json({ reviewPeriodMonths, effective })
}

// Body: { reviewPeriodMonths: number | null } — null clears the override.
// Existing templates keep their own period.
export async function PATCH(request: NextRequest) {
  const access = await requireCompany('admin')
  if (access.response) return access.response
  const { companyId } = access

  const body = await request.json()
  const value = body.reviewPeriodMonths

  if (value !== null && !isValidReviewPeriod(value)) {
    return NextResponse.json(
      {
        error:
          'reviewPeriodMonths must be null or a whole number of months, 1-120'
      },
      { status: 400 }
    )
  }

  const ok = await updateCompanyReviewPeriodMonths(companyId, value)
  if (!ok) {
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}

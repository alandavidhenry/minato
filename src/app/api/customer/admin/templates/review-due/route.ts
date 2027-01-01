import { NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { getTemplatesDueForReview } from '@/lib/template-reviews'

// The company's own self-serve templates that are overdue or due for review
// soon — backs the summary card and the notification bell.
export async function GET() {
  const access = await requireCompany('admin')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const templates = await getTemplatesDueForReview(new Date(), companyId)
    return NextResponse.json({ count: templates.length, templates })
  } catch (error) {
    console.error('Error fetching templates due for review:', error)
    return NextResponse.json(
      { error: 'Failed to fetch templates due for review' },
      { status: 500 }
    )
  }
}

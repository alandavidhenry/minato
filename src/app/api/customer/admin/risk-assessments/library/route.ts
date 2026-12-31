import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { searchRiskAssessmentLibrary } from '@/lib/risk-assessment-library'

import { fail } from '../validation'

const MAX_PAGE = 500
const MAX_QUERY_LENGTH = 200

export async function GET(request: NextRequest) {
  const access = await requireCompany('ra:edit')
  if (access.response) return access.response

  const search = request.nextUrl.searchParams
  const query = search.get('q') ?? ''
  const pageText = search.get('page') ?? '1'
  const page = Number(pageText)
  if (!/^\d+$/.test(pageText) || page < 1 || page > MAX_PAGE) {
    return fail(`page must be a whole number, 1-${MAX_PAGE}`)
  }
  if (query.length > MAX_QUERY_LENGTH) {
    return fail(`Search with ${MAX_QUERY_LENGTH} characters or fewer`)
  }

  try {
    return NextResponse.json(await searchRiskAssessmentLibrary({ query, page }))
  } catch (error) {
    console.error('Error searching the risk assessment library:', error)
    return fail('Failed to search the library', 500)
  }
}

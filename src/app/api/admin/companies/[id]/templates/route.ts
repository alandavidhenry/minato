import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getDocumentTemplatesByOwnerCompany } from '@/lib/document-templates'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id: customerCompanyId } = await params
    const templates =
      await getDocumentTemplatesByOwnerCompany(customerCompanyId)
    return NextResponse.json({ templates })
  } catch (error) {
    console.error('Error fetching company templates:', error)
    return NextResponse.json(
      { error: 'Failed to fetch templates' },
      { status: 500 }
    )
  }
}

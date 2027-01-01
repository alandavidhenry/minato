// src/app/api/admin/companies/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import {
  COMPANY_PLANS,
  COMPANY_STATUSES,
  deleteCustomerCompany,
  getCustomerCompanyById,
  updateCustomerCompany
} from '@/lib/customer-companies'
import { getFileManager } from '@/lib/file-system'
import { endCompanySessions } from '@/lib/session-guard'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id } = await params
    const company = await getCustomerCompanyById(id)

    if (!company) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 })
    }

    return NextResponse.json({ company })
  } catch (error) {
    console.error('Error fetching company:', error)
    return NextResponse.json(
      { error: 'Failed to fetch company' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id } = await params
    const { name, status, plan } = await request.json()

    if (
      (name !== undefined && (typeof name !== 'string' || !name.trim())) ||
      (status !== undefined && !COMPANY_STATUSES.includes(status)) ||
      (plan !== undefined && !COMPANY_PLANS.includes(plan))
    ) {
      return NextResponse.json(
        { error: 'Invalid company details' },
        { status: 400 }
      )
    }

    const success = await updateCustomerCompany(id, { name, status, plan })

    if (!success) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 })
    }

    if (status === 'suspended') await endCompanySessions(id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error updating company:', error)
    return NextResponse.json(
      { error: 'Failed to update company' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id } = await params

    const existing = await getCustomerCompanyById(id)
    if (!existing) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 })
    }

    const success = await deleteCustomerCompany(id)

    if (!success) {
      return NextResponse.json(
        { error: 'Cannot delete company with existing assignments' },
        { status: 409 }
      )
    }

    // Delete the company's blob folder recursively (best-effort)
    if (existing.folderPath) {
      try {
        const fileManager = getFileManager()
        await fileManager.deleteFolder(
          existing.folderPath,
          access.user.id ?? 'system',
          access.user.email ?? 'Admin'
        )
      } catch (err) {
        console.warn('Could not delete company folder:', err)
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting company:', error)
    return NextResponse.json(
      { error: 'Failed to delete company' },
      { status: 500 }
    )
  }
}

// src/app/api/admin/companies/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { buildCompanyFolderPath } from '@/lib/company-folder'
import {
  createCustomerCompany,
  getAllCustomerCompanies
} from '@/lib/customer-companies'
import { getFileManager } from '@/lib/file-system'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const companies = await getAllCustomerCompanies()
    return NextResponse.json({ companies })
  } catch (error) {
    console.error('Error fetching companies:', error)
    return NextResponse.json(
      { error: 'Failed to fetch companies' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { name, tenantId } = await request.json()

    if (!name) {
      return NextResponse.json(
        { error: 'Missing required field: name' },
        { status: 400 }
      )
    }

    const folderPath = buildCompanyFolderPath(name)
    const company = await createCustomerCompany({ name, tenantId, folderPath })

    if (!company) {
      return NextResponse.json(
        { error: 'Failed to create company' },
        { status: 500 }
      )
    }

    // Auto-create the blob folder for this company (best-effort)
    try {
      const fileManager = getFileManager()
      await fileManager.createFolder(
        folderPath,
        access.user.id ?? 'system',
        access.user.email ?? 'Admin'
      )
    } catch (err) {
      console.warn('Could not auto-create company folder:', err)
    }

    return NextResponse.json({ company })
  } catch (error) {
    console.error('Error creating company:', error)
    return NextResponse.json(
      { error: 'Failed to create company' },
      { status: 500 }
    )
  }
}

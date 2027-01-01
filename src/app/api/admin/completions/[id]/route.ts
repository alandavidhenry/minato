// src/app/api/admin/completions/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import {
  deleteCompletionRecord,
  getCompletionById
} from '@/lib/completion-records'
import {
  getRetentionEndDate,
  isWithinRetentionPeriod
} from '@/lib/data-retention'
import { deleteBlob } from '@/lib/storage'
import {
  getAdminTenantId,
  getCompletionRetentionYears
} from '@/lib/user-database'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id } = await params

    const existing = await getCompletionById(id)
    if (!existing) {
      return NextResponse.json(
        { error: 'Completion not found.' },
        { status: 404 }
      )
    }

    const tenantId = await getAdminTenantId(access.user.id)
    if (!tenantId) {
      return NextResponse.json({ error: 'No tenant found' }, { status: 404 })
    }

    const retentionYears = await getCompletionRetentionYears(tenantId)
    if (isWithinRetentionPeriod(existing.signedAt, retentionYears)) {
      const retentionEnd = getRetentionEndDate(
        existing.signedAt,
        retentionYears
      )
      return NextResponse.json(
        {
          error: `This completion is protected by the ${retentionYears}-year data retention policy until ${retentionEnd.toLocaleDateString('en-GB')}.`,
          retentionEnd: retentionEnd.toISOString()
        },
        { status: 403 }
      )
    }

    const success = await deleteCompletionRecord(id)

    if (!success) {
      return NextResponse.json(
        { error: 'Failed to delete completion.' },
        { status: 500 }
      )
    }

    // Best-effort: remove the PDF blob from storage if one exists
    if (existing.blobPath) {
      try {
        await deleteBlob(
          process.env.AZURE_STORAGE_CONTAINER_NAME!,
          existing.blobPath
        )
      } catch (err) {
        console.warn('Could not delete completion blob:', err)
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting completion:', error)
    return NextResponse.json(
      { error: 'Failed to delete completion.' },
      { status: 500 }
    )
  }
}

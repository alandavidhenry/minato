// src/app/api/documents/download/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { allows } from '@/app/api/documents/allow'
import { logActivity, ActivityType } from '@/lib/activity-logger'
import { requireFileScope } from '@/lib/file-scope'
import { getFileManager } from '@/lib/file-system'

export async function GET(request: NextRequest) {
  const access = await requireFileScope()
  if (access.response) return access.response

  try {
    const name = request.nextUrl.searchParams.get('name')
    if (!name) {
      return NextResponse.json(
        { error: 'Document name is required' },
        { status: 400 }
      )
    }

    if (!allows(access.scope, name, 'read')) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }

    // Use file manager to generate download URL
    const fileManager = getFileManager()
    const url = await fileManager.generateDownloadUrl(name)

    if (!url) {
      return NextResponse.json(
        { error: 'Failed to generate download URL. File may not exist.' },
        { status: 404 }
      )
    }

    // Log the activity
    await logActivity({
      userId: access.user.id ?? 'unknown',
      userName: access.user.name ?? 'Unknown User',
      fileName: name,
      activityType: ActivityType.DOWNLOAD,
      ipAddress: request.headers.get('x-forwarded-for') ?? undefined
    })

    return NextResponse.json({ url })
  } catch (error) {
    console.error('Download error:', error)
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Download failed'
      },
      { status: 500 }
    )
  }
}

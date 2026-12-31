// src/app/api/folders/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { canAccessPath } from '@/lib/file-access'
import { getFileManager } from '@/lib/file-system'
import { getServerSession } from '@/lib/session'

export async function GET(request: NextRequest) {
  // Check authentication
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const path = request.nextUrl.searchParams.get('path') ?? ''

    if (!canAccessPath(session.user, path, 'read')) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }

    // Use the file manager to list contents
    const fileManager = getFileManager()
    const contents = await fileManager.listContent(path)

    return NextResponse.json({
      success: true,
      path,
      contents
    })
  } catch (error) {
    console.error('Error listing folder contents:', error)
    return NextResponse.json(
      { error: 'Failed to list folder contents' },
      { status: 500 }
    )
  }
}

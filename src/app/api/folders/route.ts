// src/app/api/folders/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { allows } from '@/app/api/documents/allow'
import { requireFileScope } from '@/lib/file-scope'
import { getFileManager } from '@/lib/file-system'

export async function GET(request: NextRequest) {
  const access = await requireFileScope()
  if (access.response) return access.response

  try {
    const path = request.nextUrl.searchParams.get('path') ?? ''

    if (!allows(access.scope, path, 'read')) {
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

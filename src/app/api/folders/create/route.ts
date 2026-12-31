// src/app/api/folders/create/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { allowsNew } from '@/app/api/documents/allow'
import { requireFileScope } from '@/lib/file-scope'
import { getFileManager } from '@/lib/file-system'

export async function POST(request: NextRequest) {
  const access = await requireFileScope()
  if (access.response) return access.response

  try {
    // Parse request body
    const body = await request.json()
    const { name, path } = body

    if (!name || name.trim() === '') {
      return NextResponse.json(
        { error: 'Folder name is required' },
        { status: 400 }
      )
    }

    // Construct full folder path
    const folderPath = path ? `${path}/${name.trim()}` : name.trim()

    if (!allowsNew(access.scope, folderPath)) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }

    // Get the file manager instance
    const fileManager = getFileManager()

    // Create the folder
    const result = await fileManager.createFolder(
      folderPath,
      access.user.id ?? 'unknown',
      access.user.name ?? 'Unknown User'
    )

    if (result.success) {
      return NextResponse.json({
        success: true,
        message: result.message,
        folder: {
          name: name.trim(),
          path: folderPath
        }
      })
    } else {
      return NextResponse.json({ error: result.message }, { status: 400 })
    }
  } catch (error) {
    console.error('Error creating folder:', error)
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to create folder'
      },
      { status: 500 }
    )
  }
}

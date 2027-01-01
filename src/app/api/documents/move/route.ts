// src/app/api/documents/move/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { allows, allowsNew } from '@/app/api/documents/allow'
import { normaliseBlobPath } from '@/lib/file-access'
import { requireFileScope } from '@/lib/file-scope'
import { getFileManager } from '@/lib/file-system'

// Where moveFile and moveFolder will put the item: a target that already ends
// in the item's name is the full new path, anything else is the folder
function movedTo(source: string, target: string, isFolder: boolean): string {
  const name = source.split('/').pop() ?? ''
  if (!target) return name
  if (target.endsWith(`/${name}`) || (!isFolder && target === name)) {
    return target
  }
  return `${target}/${name}`
}

export async function POST(request: NextRequest) {
  const access = await requireFileScope()
  if (access.response) return access.response

  try {
    // Parse request body
    const body = await request.json()
    const { sourcePath, targetPath, isFolder } = body

    if (!sourcePath || targetPath === undefined) {
      return NextResponse.json(
        { error: 'Source and target paths are required' },
        { status: 400 }
      )
    }

    const source = normaliseBlobPath(sourcePath)
    const target = normaliseBlobPath(targetPath)

    if (
      !allows(access.scope, sourcePath, 'write') ||
      target === null ||
      (access.scope.root !== null && target !== targetPath) ||
      !allowsNew(access.scope, movedTo(source!, target, Boolean(isFolder)))
    ) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }

    // Get the file manager instance
    const fileManager = getFileManager()

    // Move the file or folder
    let result
    if (isFolder) {
      result = await fileManager.moveFolder(
        sourcePath,
        targetPath,
        access.user.id ?? 'unknown',
        access.user.name ?? 'Unknown User'
      )
    } else {
      result = await fileManager.moveFile(
        sourcePath,
        targetPath,
        access.user.id ?? 'unknown',
        access.user.name ?? 'Unknown User'
      )
    }

    if (result.success) {
      return NextResponse.json({
        success: true,
        message: result.message,
        sourcePath,
        targetPath,
        data: result.data
      })
    } else {
      console.error('Move error:', result.message)
      return NextResponse.json({ error: result.message }, { status: 400 })
    }
  } catch (error) {
    console.error('Error moving item:', error)
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to move item'
      },
      { status: 500 }
    )
  }
}

// src/app/api/documents/rename/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { allows, allowsNew, parentOf } from '@/app/api/documents/allow'
import { normaliseBlobPath } from '@/lib/file-access'
import { requireFileScope } from '@/lib/file-scope'
import { getFileManager } from '@/lib/file-system'

// Where renameFile and renameFolder will put the item: files keep their
// extension
function renamedTo(path: string, newName: string, isFolder: boolean): string {
  const name = path.split('/').pop() ?? ''
  const extension =
    !isFolder && name.includes('.') ? name.slice(name.lastIndexOf('.')) : ''
  const parent = parentOf(path)
  return `${parent ? `${parent}/` : ''}${newName}${extension}`
}

export async function POST(request: NextRequest) {
  const access = await requireFileScope()
  if (access.response) return access.response

  try {
    // Parse request body
    const body = await request.json()
    const { path, newName, isFolder } = body

    if (!path || !newName) {
      return NextResponse.json(
        { error: 'Path and new name are required' },
        { status: 400 }
      )
    }

    // newName must be one path segment
    const isSingleSegment =
      typeof newName === 'string' &&
      !newName.includes('/') &&
      Boolean(normaliseBlobPath(newName))

    if (
      !allows(access.scope, path, 'write') ||
      !isSingleSegment ||
      !allowsNew(
        access.scope,
        renamedTo(normaliseBlobPath(path)!, newName, Boolean(isFolder))
      )
    ) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }

    // Get the file manager instance
    const fileManager = getFileManager()

    // Rename the file or folder
    let result
    if (isFolder) {
      result = await fileManager.renameFolder(
        path,
        newName,
        access.user.id ?? 'unknown',
        access.user.name ?? 'Unknown User'
      )
    } else {
      result = await fileManager.renameFile(
        path,
        newName,
        access.user.id ?? 'unknown',
        access.user.name ?? 'Unknown User'
      )
    }

    if (result.success) {
      return NextResponse.json({
        success: true,
        message: result.message,
        oldPath: path,
        newPath: result.data?.newPath
      })
    } else {
      console.error('Rename error:', result.message)
      return NextResponse.json({ error: result.message }, { status: 400 })
    }
  } catch (error) {
    console.error('Error renaming item:', error)
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to rename item'
      },
      { status: 500 }
    )
  }
}

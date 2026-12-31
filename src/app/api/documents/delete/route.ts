// src/app/api/documents/delete/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { allows } from '@/app/api/documents/allow'
import { normaliseBlobPath } from '@/lib/file-access'
import { requireFileScope } from '@/lib/file-scope'
import { getFileManager } from '@/lib/file-system'

interface DeleteRequestBody {
  items?: Array<{
    name: string
    isFolder?: boolean
    path?: string
  }>
  names?: string[]
}

interface DeleteResult {
  name: string
  path?: string
  isFolder: boolean
  success: boolean
  deletedCount?: number
  message: string
}

export async function DELETE(request: NextRequest) {
  const access = await requireFileScope()
  if (access.response) return access.response

  try {
    // Get file manager instance
    const fileManager = getFileManager()

    // Parse request
    const requestBody = (await request
      .json()
      .catch(() => ({}) as DeleteRequestBody)) as DeleteRequestBody

    // Check every path up front so a mixed request deletes nothing. Only the
    // path that will be deleted needs write access; the other field of an item
    // is a label, but must still be a safe path.
    const targets: unknown[] = []
    const others: unknown[] = []
    if (Array.isArray(requestBody.items)) {
      for (const item of requestBody.items) {
        const target = item?.isFolder ? (item.path ?? item.name) : item?.name
        targets.push(target)
        for (const value of [item?.name, item?.path]) {
          if (value != null && value !== target) others.push(value)
        }
      }
    }
    if (Array.isArray(requestBody.names)) targets.push(...requestBody.names)
    const queryName = request.nextUrl.searchParams.get('name')
    if (queryName) targets.push(queryName)

    if (
      !targets.every((path) => allows(access.scope, path, 'write')) ||
      others.some((path) => normaliseBlobPath(path) === null)
    ) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }

    // Handle items deletion (files or folders)
    if (requestBody.items && Array.isArray(requestBody.items)) {
      const results: DeleteResult[] = []

      for (const item of requestBody.items) {
        const itemPath = item.path ?? item.name

        if (item.isFolder) {
          const result = await fileManager.deleteFolder(
            itemPath,
            access.user.id ?? 'unknown',
            access.user.name ?? 'Unknown User'
          )

          results.push({
            name: item.name,
            path: itemPath,
            isFolder: true,
            success: result.success,
            deletedCount: result.data?.deletedCount ?? 0,
            message: result.message
          })
        } else {
          // For files, use the file manager
          const result = await fileManager.deleteFile(
            item.name,
            access.user.id ?? 'unknown',
            access.user.name ?? 'Unknown User'
          )

          results.push({
            name: item.name,
            isFolder: false,
            success: result.success,
            message: result.message
          })
        }
      }

      return NextResponse.json({ results })
    }

    // Handle legacy names array
    if (requestBody.names && Array.isArray(requestBody.names)) {
      const results: DeleteResult[] = []

      for (const name of requestBody.names) {
        // For legacy support, we need to determine if it's a file or folder
        const isFolder = name.includes('/') && !name.includes('.')

        if (isFolder) {
          const result = await fileManager.deleteFolder(
            name,
            access.user.id ?? 'unknown',
            access.user.name ?? 'Unknown User'
          )

          results.push({
            name,
            path: name,
            isFolder: true,
            success: result.success,
            deletedCount: result.data?.deletedCount ?? 0,
            message: result.message
          })
        } else {
          const result = await fileManager.deleteFile(
            name,
            access.user.id ?? 'unknown',
            access.user.name ?? 'Unknown User'
          )

          results.push({
            name,
            isFolder: false,
            success: result.success,
            message: result.message
          })
        }
      }

      return NextResponse.json({ results })
    }

    // For single file deletion via query parameter (legacy support)
    const name = request.nextUrl.searchParams.get('name')
    if (name) {
      // Check if it's a folder (crude heuristic)
      const isFolder = name.includes('/') && !name.includes('.')

      if (isFolder) {
        const result = await fileManager.deleteFolder(
          name,
          access.user.id ?? 'unknown',
          access.user.name ?? 'Unknown User'
        )

        return NextResponse.json({
          name,
          isFolder: true,
          success: result.success,
          deletedCount: result.data?.deletedCount ?? 0,
          message: result.message
        })
      } else {
        const result = await fileManager.deleteFile(
          name,
          access.user.id ?? 'unknown',
          access.user.name ?? 'Unknown User'
        )

        return NextResponse.json({
          name,
          isFolder: false,
          success: result.success,
          message: result.message
        })
      }
    }

    return NextResponse.json(
      { error: 'Invalid request, no items to delete specified' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Delete error:', error)
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Delete operation failed'
      },
      { status: 500 }
    )
  }
}

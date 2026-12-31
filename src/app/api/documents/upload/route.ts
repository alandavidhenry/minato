// src/app/api/documents/upload/route.ts
import { BlobServiceClient } from '@azure/storage-blob'
import { NextRequest, NextResponse } from 'next/server'

import { logActivity, ActivityType } from '@/lib/activity-logger'
import { canAccessPath } from '@/lib/file-access'
import { getServerSession } from '@/lib/session'
import {
  parseFileName,
  createVersionedFileName,
  generateVersionId
} from '@/lib/version-manager'

export async function POST(request: NextRequest) {
  // Check authentication
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const isNewVersion = formData.get('isNewVersion') === 'true'
    const originalFileName = formData.get('originalFileName') as string | null
    const folderPath = formData.get('folderPath') as string | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    // Validate file size (optional)
    const maxSize = 50 * 1024 * 1024 // 50MB
    if (file.size > maxSize) {
      return NextResponse.json(
        {
          error: 'File size exceeds 50MB limit'
        },
        { status: 400 }
      )
    }

    // Determine the full path including folder if specified
    const basePath = folderPath ? `${folderPath}/` : ''

    const canWrite = (path: string) =>
      canAccessPath(session.user, path, 'write')

    // Check before the existence lookup below touches storage
    if (
      !canWrite(`${basePath}${file.name}`) ||
      (originalFileName && !canWrite(originalFileName))
    ) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer()
    // Convert ArrayBuffer to Buffer
    const buffer = Buffer.from(arrayBuffer)

    // Upload to Azure Storage
    const blobServiceClient = BlobServiceClient.fromConnectionString(
      process.env.AZURE_STORAGE_CONNECTION_STRING!
    )
    const containerClient = blobServiceClient.getContainerClient(
      process.env.AZURE_STORAGE_CONTAINER_NAME!
    )

    let fileName = file.name

    if (isNewVersion && originalFileName) {
      // This is a new version of an existing file
      const { baseName, extension } = parseFileName(originalFileName)
      const versionId = generateVersionId()
      fileName = createVersionedFileName(`${baseName}${extension}`, versionId)
    } else {
      // Check if file already exists and make it a version if it does
      const fullPath = `${basePath}${fileName}`
      const blobClient = containerClient.getBlockBlobClient(fullPath)
      const exists = await blobClient.exists()

      if (exists) {
        const versionId = generateVersionId()
        const fileNameOnly = fileName
        const versionedFileName = createVersionedFileName(
          fileNameOnly,
          versionId
        )
        fileName = versionedFileName
      }
    }

    // Construct the full path including any folder
    const fullPath = `${basePath}${fileName}`

    // The versioned name is what gets written, so check it too
    if (!canWrite(fullPath)) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }

    const uploadBlobClient = containerClient.getBlockBlobClient(fullPath)
    await uploadBlobClient.uploadData(buffer, {
      blobHTTPHeaders: {
        blobContentType: file.type || 'application/octet-stream'
      }
    })

    if (session?.user) {
      await logActivity({
        userId: session.user.id,
        userName: session.user.name ?? session.user.email ?? 'Unknown user',
        fileName: fullPath,
        activityType: isNewVersion
          ? ActivityType.NEW_VERSION
          : ActivityType.UPLOAD,
        ipAddress:
          request.headers.get('x-forwarded-for') ??
          request.headers.get('x-real-ip') ??
          undefined
      })
    }

    return NextResponse.json({
      message: 'File uploaded successfully',
      fileName: fullPath,
      isVersion: isNewVersion || fullPath !== `${basePath}${file.name}`
    })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json(
      { error: 'Failed to upload file' },
      { status: 500 }
    )
  }
}

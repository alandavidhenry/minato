// src/app/api/documents/versions/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { allows } from '@/app/api/documents/allow'
import { requireFileScope } from '@/lib/file-scope'
import { getDocumentVersions } from '@/lib/list-blobs'

export async function GET(request: NextRequest) {
  const access = await requireFileScope()
  if (access.response) return access.response

  const searchParams = request.nextUrl.searchParams
  const baseName = searchParams.get('baseName')

  if (!baseName) {
    return NextResponse.json(
      { error: 'Base name is required' },
      { status: 400 }
    )
  }

  // The company folder itself is not a document: its name would also match
  // files beside it
  if (
    !allows(access.scope, baseName, 'read') ||
    baseName === access.scope.root
  ) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
  }

  try {
    // Get all versions of this document
    const versions = await getDocumentVersions(baseName)

    // Format versions for the response
    const formattedVersions = versions.map((version) => ({
      fileName: version.name,
      versionNumber: version.versionNumber,
      uploadedAt: version.uploadedAt,
      size: version.size
    }))

    return NextResponse.json({
      versions: formattedVersions,
      totalVersions: versions.length
    })
  } catch (error) {
    console.error('Error fetching document versions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch document versions' },
      { status: 500 }
    )
  }
}

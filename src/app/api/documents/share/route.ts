// src/app/api/documents/share/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { allows } from '@/app/api/documents/allow'
import { buildContentDisposition } from '@/lib/content-disposition'
import { requireFileScope } from '@/lib/file-scope'
import { parseShareDays } from '@/lib/share-expiry'
import { generateSasToken } from '@/lib/storage'

export async function GET(request: NextRequest) {
  const access = await requireFileScope()
  if (access.response) return access.response

  const searchParams = request.nextUrl.searchParams
  const name = searchParams.get('name')
  const expirationDaysParam = searchParams.get('expirationDays')

  if (!name) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  }

  // A link works for anyone who has it, so making one takes more than viewing
  if (!allows(access.scope, name, 'read') || !access.scope.canWrite) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
  }

  const expirationDays = parseShareDays(expirationDaysParam)

  try {
    // Generate a SAS token with the specified expiration
    const sasUrl = await generateSasToken(
      process.env.AZURE_STORAGE_CONTAINER_NAME!,
      name,
      {
        permissions: 'r', // Read-only permission
        startsOn: new Date(Date.now() - 60 * 1000), // Start 1 minute ago
        expiresOn: new Date(Date.now() + expirationDays * 24 * 60 * 60 * 1000), // Expire in specified days
        contentDisposition: buildContentDisposition('inline', name)
      }
    )

    // Create a shareable URL that points to our app's document viewer or direct download
    let shareUrl
    if (name.toLowerCase().endsWith('.pdf')) {
      // For PDFs, point to the in-app viewer
      const viewerUrl = `${request.nextUrl.origin}/shared/view?url=${encodeURIComponent(sasUrl)}&name=${encodeURIComponent(name)}`
      shareUrl = viewerUrl
    } else {
      // For non-PDFs, provide the direct download URL
      shareUrl = sasUrl
    }

    return NextResponse.json(
      { shareUrl },
      {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        }
      }
    )
  } catch (error) {
    console.error('Share error:', error)
    return NextResponse.json(
      { error: 'Failed to generate share URL' },
      { status: 500 }
    )
  }
}

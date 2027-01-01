// src/app/api/customer/completions/[id]/share/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireSigner } from '@/lib/access'
import { getCompletionById } from '@/lib/completion-records'
import { parseShareDays } from '@/lib/share-expiry'
import { generateSasToken } from '@/lib/storage'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireSigner()
  if (access.response) return access.response

  const userId = access.user.id

  const expirationDays = parseShareDays(
    request.nextUrl.searchParams.get('expirationDays')
  )

  try {
    const { id } = await params
    const completion = await getCompletionById(id)

    if (!completion || completion.signedById !== userId) {
      return NextResponse.json(
        { error: 'Completion not found.' },
        { status: 404 }
      )
    }

    if (!completion.blobPath) {
      return NextResponse.json(
        { error: 'PDF not available for this completion.' },
        { status: 404 }
      )
    }

    const sasUrl = await generateSasToken(
      process.env.AZURE_STORAGE_CONTAINER_NAME!,
      completion.blobPath,
      {
        permissions: 'r',
        startsOn: new Date(Date.now() - 60 * 1000),
        expiresOn: new Date(Date.now() + expirationDays * 24 * 60 * 60 * 1000),
        contentDisposition: `inline; filename="completion-${id}.pdf"`
      }
    )

    const shareUrl = `${request.nextUrl.origin}/shared/view?url=${encodeURIComponent(sasUrl)}&name=${encodeURIComponent(`completion-${id}.pdf`)}`

    return NextResponse.json({ shareUrl })
  } catch (error) {
    console.error('Error generating completion share URL:', error)
    return NextResponse.json(
      { error: 'Failed to generate share link.' },
      { status: 500 }
    )
  }
}

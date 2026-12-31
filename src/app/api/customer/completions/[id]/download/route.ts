// src/app/api/customer/completions/[id]/download/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireSigner } from '@/lib/access'
import { getCompletionById } from '@/lib/completion-records'
import { generateSasToken } from '@/lib/storage'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireSigner()
  if (access.response) return access.response

  const userId = access.user.id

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

    const url = await generateSasToken(
      process.env.AZURE_STORAGE_CONTAINER_NAME!,
      completion.blobPath,
      {
        permissions: 'r',
        contentDisposition: `attachment; filename="completion-${id}.pdf"`
      }
    )

    return NextResponse.json({ url })
  } catch (error) {
    console.error('Error generating completion download URL:', error)
    return NextResponse.json(
      { error: 'Failed to generate download link' },
      { status: 500 }
    )
  }
}

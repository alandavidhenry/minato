// src/app/api/customer/completions/route.ts
import { NextResponse } from 'next/server'

import { requireSigner } from '@/lib/access'
import { getCompletionsForUser } from '@/lib/completion-records'

export async function GET() {
  const access = await requireSigner()
  if (access.response) return access.response

  const userId = access.user.id

  try {
    const completions = await getCompletionsForUser(userId)
    return NextResponse.json({ completions })
  } catch (error) {
    console.error('Error fetching completions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch completions' },
      { status: 500 }
    )
  }
}

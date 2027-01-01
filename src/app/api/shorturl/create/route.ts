// src/app/api/shorturl/create/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { getServerSession } from '@/lib/session'
import { parseShareDays } from '@/lib/share-expiry'
import { createShortUrl } from '@/lib/url-shortener'

// Only links to this app or its storage may be shortened
function parseAllowedUrl(url: unknown, appOrigin: string): URL | null {
  if (typeof url !== 'string' || !URL.canParse(url)) return null
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null

  const authUrl = process.env.BETTER_AUTH_URL
  const origins = [appOrigin]
  if (authUrl && URL.canParse(authUrl)) origins.push(new URL(authUrl).origin)
  if (origins.includes(parsed.origin)) return parsed

  const storageHost = process.env.AZURE_STORAGE_PROXY_HOST?.toLowerCase()
  const isStorage =
    parsed.protocol === 'https:' && parsed.hostname === storageHost
  return isStorage ? parsed : null
}

export async function POST(request: NextRequest) {
  // Check authentication
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const data = await request.json()
    const { url, expirationDays } = data

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 })
    }

    const target = parseAllowedUrl(url, request.nextUrl.origin)
    if (!target) {
      return NextResponse.json(
        { error: 'This link cannot be shortened.' },
        { status: 400 }
      )
    }

    // Create short URL
    const shortCode = await createShortUrl(
      target.href,
      parseShareDays(expirationDays)
    )

    // Generate full shortened URL
    const host = request.headers.get('host') ?? 'localhost:3000'
    const protocol = host.includes('localhost') ? 'http' : 'https'
    const shortUrl = `${protocol}://${host}/s/${shortCode}`

    return NextResponse.json({ shortUrl, originalUrl: target.href })
  } catch (error) {
    console.error('Error creating short URL:', error)
    return NextResponse.json(
      { error: 'Failed to create short URL' },
      { status: 500 }
    )
  }
}

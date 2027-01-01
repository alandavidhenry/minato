// Response headers for stored files served from our own origin. Customers choose
// what they upload and its content type, so only types a browser cannot run as
// a page keep theirs. Anything else (HTML, SVG) is a plain download.
const INLINE_TYPES = new Set([
  'application/pdf',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp'
])

export function getProxyHeaders(
  contentType: string | null
): Record<string, string> {
  const type = (contentType ?? '').split(';')[0].trim().toLowerCase()
  const inline = INLINE_TYPES.has(type)
  return {
    'Content-Type': inline ? type : 'application/octet-stream',
    'Content-Disposition': inline ? 'inline' : 'attachment',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, max-age=3600'
  }
}

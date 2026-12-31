/** Where to go after sign-in. Only pages of this site, never another address. */
export function safeCallbackPath(value: string | null): string {
  if (!value) return '/'
  try {
    const url = new URL(value, 'https://minato.invalid')
    return url.origin === 'https://minato.invalid'
      ? `${url.pathname}${url.search}${url.hash}`.replace(/^\/+/, '/')
      : '/'
  } catch {
    return '/'
  }
}

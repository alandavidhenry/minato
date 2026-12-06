import { NextRequest, NextResponse } from 'next/server'

import { auth } from '@/lib/auth'
import { CUSTOMER_ROLES, UserRole } from '@/types/rbac'

const STAFF_ONLY_PATHS = ['/documents', '/scan']

export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers })

  if (!session) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/signin'
    url.searchParams.set('callbackUrl', request.nextUrl.pathname)
    return NextResponse.redirect(url)
  }

  const roles: UserRole[] = [session.user.role as UserRole]
  const isCustomer = roles.some((r) => CUSTOMER_ROLES.includes(r))
  const isStaffOnlyPath = STAFF_ONLY_PATHS.some((p) =>
    request.nextUrl.pathname.startsWith(p)
  )

  if (isCustomer && isStaffOnlyPath) {
    const url = request.nextUrl.clone()
    url.pathname = '/customer'
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/documents/:path*',
    '/scan/:path*',
    '/customer/:path*',
    '/profile/:path*',
    '/profile'
  ]
}

// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { enrollUserInMatchingAssignments } from '@/lib/assignments'
import { createUser } from '@/lib/user-database'
import { isUserRole, UserRole } from '@/types/rbac'

// POST: Register a new user (admin only)
export async function POST(request: NextRequest) {
  // Check if user is admin (only admins can create users)

  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const data = await request.json()

    if (!data.displayName) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const role = data.role || 'Customer User'
    if (!isUserRole(role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    }
    if (role === UserRole.PLATFORM_ADMIN && data.customerCompanyId) {
      return NextResponse.json(
        { error: 'Owner admins cannot belong to a company' },
        { status: 400 }
      )
    }

    const hasEmail = Boolean(data.email)
    const hasPassword = Boolean(data.password)

    // Workers with email must also have a password
    if (hasEmail && !hasPassword) {
      return NextResponse.json(
        { error: 'Password is required when email is provided' },
        { status: 400 }
      )
    }

    // No-email workers must have a line manager for notification routing
    if (!hasEmail && !data.lineManagerId) {
      return NextResponse.json(
        {
          error:
            'No-email workers must have a line manager assigned for notification routing'
        },
        { status: 400 }
      )
    }

    const user = await createUser({
      email: data.email || undefined,
      password: data.password || undefined,
      displayName: data.displayName,
      role,
      jobRole: data.jobRole || undefined,
      customerCompanyId: data.customerCompanyId || undefined,
      lineManagerId: data.lineManagerId || undefined
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User already exists or could not be created' },
        { status: 400 }
      )
    }

    if (user.customerCompanyId) {
      await enrollUserInMatchingAssignments(
        user.id,
        user.customerCompanyId,
        user.jobRole
      )
    }

    return NextResponse.json({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      createdAt: user.createdAt
    })
  } catch (error) {
    console.error('Error creating user:', error)
    return NextResponse.json(
      { error: 'Failed to create user' },
      { status: 500 }
    )
  }
}

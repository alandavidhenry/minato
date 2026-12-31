// src/app/api/admin/users/create/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { createUser } from '@/lib/user-database'
import { isUserRole, UserRole } from '@/types/rbac'

// Middleware to check admin permissions
// POST: Create a new user
export async function POST(request: NextRequest) {
  // Check admin permissions
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const data = await request.json()

    // Basic validation
    if (!data.displayName || !data.email || !data.password) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const role = data.role || 'Customer User'
    if (!isUserRole(role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    }
    if (
      role === UserRole.PLATFORM_ADMIN &&
      (data.customerCompanyId || data.companyId)
    ) {
      return NextResponse.json(
        { error: 'Owner admins cannot belong to a company' },
        { status: 400 }
      )
    }

    // Create the user in your local database
    const newUser = await createUser({
      displayName: data.displayName,
      email: data.email,
      password: data.password,
      role
    })

    if (!newUser) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 400 }
      )
    }

    // Format the response to match what the frontend expects
    const formattedUser = {
      id: newUser.id,
      displayName: newUser.displayName,
      mail: newUser.email,
      userPrincipalName: newUser.email,
      accountEnabled: true,
      createdDateTime: newUser.createdAt,
      role: newUser.role
    }

    return NextResponse.json({ user: formattedUser })
  } catch (error) {
    console.error('Error creating user:', error)
    return NextResponse.json(
      { error: 'Failed to create user' },
      { status: 500 }
    )
  }
}

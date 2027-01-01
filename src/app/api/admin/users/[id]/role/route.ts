// src/app/api/admin/users/[id]/role/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { updateUser } from '@/lib/user-database'
import { isUserRole, UserRole } from '@/types/rbac'

// Middleware to check admin permissions
// POST: Assign a role to a user
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id: userId } = await params
    const { role, customerCompanyId } = await request.json()

    if (!role) {
      return NextResponse.json({ error: 'Role is required' }, { status: 400 })
    }

    if (!isUserRole(role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    }

    // Owner admins belong to no company
    const success = await updateUser(
      userId,
      role === UserRole.PLATFORM_ADMIN
        ? { role, customerCompanyId: null }
        : {
            role,
            ...(customerCompanyId !== undefined && { customerCompanyId })
          }
    )

    if (!success) {
      return NextResponse.json(
        { error: 'Failed to assign role. User not found.' },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error assigning role:', error)
    return NextResponse.json(
      { error: 'Failed to assign role' },
      { status: 500 }
    )
  }
}

// DELETE: Reset role to Customer
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id: userId } = await params

    const success = await updateUser(userId, { role: 'Customer User' })

    if (!success) {
      return NextResponse.json(
        { error: 'Failed to remove role. User not found.' },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error removing role:', error)
    return NextResponse.json(
      { error: 'Failed to remove role' },
      { status: 500 }
    )
  }
}

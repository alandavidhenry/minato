// src/app/api/admin/users/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { enrollUserInMatchingAssignments } from '@/lib/assignments'
import { getKioskReports } from '@/lib/company-users'
import {
  deleteUser,
  getUserById,
  setUserActive,
  updateUser
} from '@/lib/user-database'
import { isUserRole, UserRole } from '@/types/rbac'

// Middleware to check admin permissions
// GET: Get a specific user
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id: userId } = await params

    const user = await getUserById(userId)

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const formattedUser = {
      id: user.id,
      displayName: user.displayName,
      mail: user.email,
      userPrincipalName: user.email,
      accountEnabled: !user.deactivatedAt,
      createdDateTime: user.createdAt,
      role: user.role,
      jobRole: user.jobRole,
      lineManagerId: user.lineManagerId,
      employeeNumber: user.employeeNumber,
      dateOfBirth: user.dateOfBirth,
      customerCompanyId: user.customerCompanyId
    }

    return NextResponse.json({ user: formattedUser })
  } catch (error) {
    console.error('Error fetching user:', error)
    return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 })
  }
}

// PATCH: Update a user
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id: userId } = await params
    const updates = await request.json()

    const userUpdates: Partial<{
      displayName: string
      role: string
      jobRole: string | null
      customerCompanyId: string | null
      lineManagerId: string | null
      employeeNumber: string | null
      dateOfBirth: string | null
    }> = {}
    if (updates.displayName) userUpdates.displayName = updates.displayName
    if (updates.role) {
      if (!isUserRole(updates.role)) {
        return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
      }
      if (
        updates.role === UserRole.PLATFORM_ADMIN &&
        updates.customerCompanyId
      ) {
        return NextResponse.json(
          { error: 'Owner admins cannot belong to a company' },
          { status: 400 }
        )
      }
      userUpdates.role = updates.role
      // Owner admins belong to no company
      if (updates.role === UserRole.PLATFORM_ADMIN) {
        userUpdates.customerCompanyId = null
      }
    }
    if ('jobRole' in updates) userUpdates.jobRole = updates.jobRole ?? null
    if (updates.customerCompanyId !== undefined)
      userUpdates.customerCompanyId = updates.customerCompanyId
    if ('lineManagerId' in updates)
      userUpdates.lineManagerId = updates.lineManagerId ?? null
    if ('employeeNumber' in updates)
      userUpdates.employeeNumber = updates.employeeNumber ?? null
    if ('dateOfBirth' in updates)
      userUpdates.dateOfBirth = updates.dateOfBirth ?? null

    if (updates.accountEnabled === false) {
      if (userId === access.user.id) {
        return NextResponse.json(
          { error: 'You cannot disable your own account' },
          { status: 400 }
        )
      }
      const reports = await getKioskReports(userId)
      if (reports.length > 0) {
        return NextResponse.json(
          {
            error: `Choose another line manager first for: ${reports.join(', ')}`
          },
          { status: 409 }
        )
      }
    }

    const success =
      (await updateUser(userId, userUpdates)) &&
      (typeof updates.accountEnabled !== 'boolean' ||
        (await setUserActive(userId, updates.accountEnabled)))

    if (!success) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if ('jobRole' in userUpdates) {
      const updatedUser = await getUserById(userId)
      if (updatedUser?.customerCompanyId) {
        await enrollUserInMatchingAssignments(
          userId,
          updatedUser.customerCompanyId,
          updatedUser.jobRole
        )
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error updating user:', error)
    return NextResponse.json(
      { error: 'Failed to update user' },
      { status: 500 }
    )
  }
}

// DELETE: Delete a user
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id: userId } = await params

    const success = await deleteUser(userId)

    if (!success) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting user:', error)
    return NextResponse.json(
      { error: 'Failed to delete user' },
      { status: 500 }
    )
  }
}

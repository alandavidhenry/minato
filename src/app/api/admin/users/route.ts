// src/app/api/admin/users/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getAllCustomerCompanies } from '@/lib/customer-companies'
import { getAllUsers } from '@/lib/user-database'

// Middleware to check admin permissions
// GET: List all users
export async function GET(_request: NextRequest) {
  // Check admin permissions
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const [users, companies] = await Promise.all([
      getAllUsers(),
      getAllCustomerCompanies()
    ])
    const companyNameMap = new Map(companies.map((c) => [c.id, c.name]))

    // Format the users for API consumption
    const formattedUsers = users.map((user) => ({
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
      customerCompanyId: user.customerCompanyId,
      customerCompanyName: user.customerCompanyId
        ? (companyNameMap.get(user.customerCompanyId) ?? null)
        : null,
      appRoleAssignments: [
        {
          id: 'local-role',
          resourceDisplayName: 'Minato',
          principalDisplayName: user.displayName,
          appRoleId: user.role
        }
      ]
    }))

    return NextResponse.json({ users: formattedUsers })
  } catch (error) {
    console.error('Error fetching users:', error)
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    )
  }
}

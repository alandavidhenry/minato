import { NextRequest } from 'next/server'

import { requireOwner } from '@/lib/access'
import {
  getAdminTenantId,
  getTenantProfilePermissions,
  updateProfilePermissions
} from '@/lib/user-database'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  const tenantId = await getAdminTenantId(access.user.id)
  if (!tenantId)
    return Response.json({ error: 'No tenant found' }, { status: 404 })

  const permissions = await getTenantProfilePermissions(tenantId)
  return Response.json({ permissions })
}

export async function PATCH(req: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  const tenantId = await getAdminTenantId(access.user.id)
  if (!tenantId)
    return Response.json({ error: 'No tenant found' }, { status: 404 })

  const body = await req.json()
  const { canEditDisplayName, canEditEmail, canEditJobRole } = body

  const ok = await updateProfilePermissions(tenantId, {
    ...(typeof canEditDisplayName === 'boolean' && { canEditDisplayName }),
    ...(typeof canEditEmail === 'boolean' && { canEditEmail }),
    ...(typeof canEditJobRole === 'boolean' && { canEditJobRole })
  })

  if (!ok) return Response.json({ error: 'Failed to save' }, { status: 500 })
  return Response.json({ success: true })
}

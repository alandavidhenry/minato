import { NextRequest } from 'next/server'

import { requireOwner } from '@/lib/access'
import {
  DEFAULT_RENEWAL_LEAD_DAYS,
  isValidRenewalLeadDays,
  MAX_RENEWAL_LEAD_DAYS,
  MIN_RENEWAL_LEAD_DAYS
} from '@/lib/completion-validity'
import {
  getAdminTenantId,
  getRenewalLeadDays,
  updateRenewalLeadDays
} from '@/lib/user-database'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  const tenantId = await getAdminTenantId(access.user.id)
  if (!tenantId)
    return Response.json({ error: 'No tenant found' }, { status: 404 })

  return Response.json({
    renewalLeadDays: await getRenewalLeadDays(tenantId),
    min: MIN_RENEWAL_LEAD_DAYS,
    max: MAX_RENEWAL_LEAD_DAYS,
    default: DEFAULT_RENEWAL_LEAD_DAYS
  })
}

export async function PATCH(req: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  const body = await req.json()
  const renewalLeadDays = Number(body.renewalLeadDays)

  if (!isValidRenewalLeadDays(renewalLeadDays)) {
    return Response.json(
      {
        error: `renewalLeadDays must be an integer between ${MIN_RENEWAL_LEAD_DAYS} and ${MAX_RENEWAL_LEAD_DAYS}.`
      },
      { status: 400 }
    )
  }

  const tenantId = await getAdminTenantId(access.user.id)
  if (!tenantId)
    return Response.json({ error: 'No tenant found' }, { status: 404 })

  const ok = await updateRenewalLeadDays(tenantId, renewalLeadDays)
  if (!ok) return Response.json({ error: 'Failed to save' }, { status: 500 })
  return Response.json({ success: true })
}

// The company setting that makes a second person approve each risk assessment,
// and who those people are. The approval itself is in company-risk-assessments.
import { getEffectivePermissions } from '@/types/company-permissions'
import type { UserRole } from '@/types/rbac'

import { sendApprovalRequest, sendApprovalReturned } from './email'
import prisma from './prisma'

/** With fewer, someone's own assessment could never be approved */
export const MIN_APPROVERS = 2

export interface SecondApprovalSetting {
  enabled: boolean
  /** People who can sign in and approve */
  approvers: number
}

interface Approver {
  id: string
  name: string
  email: string
}

async function listApprovers(companyId: string): Promise<Approver[]> {
  const users = await prisma.user.findMany({
    where: {
      customerCompanyId: companyId,
      deactivatedAt: null,
      email: { not: null },
      // Someone who has not accepted their invitation cannot approve yet
      accounts: { some: { password: { not: null } } }
    },
    select: {
      id: true,
      displayName: true,
      email: true,
      role: true,
      companyPermissions: true
    }
  })
  return users
    .filter((user) =>
      getEffectivePermissions({
        roles: [user.role as UserRole],
        companyPermissions: user.companyPermissions
      }).includes('ra:approve')
    )
    .map((user) => ({
      id: user.id,
      name: user.displayName,
      email: user.email!
    }))
}

export async function getSecondApproval(
  companyId: string
): Promise<SecondApprovalSetting> {
  const [company, approvers] = await Promise.all([
    prisma.customerCompany.findUnique({
      where: { id: companyId },
      select: { requireSecondApproval: true }
    }),
    listApprovers(companyId)
  ])
  return {
    enabled: company?.requireSecondApproval ?? false,
    approvers: approvers.length
  }
}

/** False when there are too few approvers to turn it on */
export async function setSecondApproval(
  companyId: string,
  enabled: boolean
): Promise<boolean> {
  if (enabled && (await listApprovers(companyId)).length < MIN_APPROVERS) {
    return false
  }
  await prisma.customerCompany.update({
    where: { id: companyId },
    data: { requireSecondApproval: enabled }
  })
  return true
}

const linkTo = (id: string) =>
  `${process.env.BETTER_AUTH_URL ?? ''}/customer/admin/risk-assessments/${id}`

/** Fire-and-forget: email errors never affect the request */
export function notifyApprovers(
  companyId: string,
  ra: { id: string; title: string },
  submitter: { id: string; name: string }
): void {
  listApprovers(companyId)
    .then((approvers) =>
      sendApprovalRequest(
        approvers.filter((approver) => approver.id !== submitter.id),
        ra.title,
        submitter.name,
        linkTo(ra.id)
      )
    )
    .catch((error: unknown) => {
      console.error('Approval request email error:', error)
    })
}

/** Fire-and-forget: email errors never affect the request */
export function notifySentBack(
  companyId: string,
  ra: { id: string; title: string },
  submittedById: string,
  sentBack: { by: string; comment: string }
): void {
  prisma.user
    .findFirst({
      where: {
        id: submittedById,
        customerCompanyId: companyId,
        deactivatedAt: null
      },
      select: { displayName: true, email: true }
    })
    .then((user) => {
      if (!user?.email) return
      return sendApprovalReturned(
        { email: user.email, name: user.displayName },
        ra.title,
        sentBack.by,
        sentBack.comment,
        linkTo(ra.id)
      )
    })
    .catch((error: unknown) => {
      console.error('Sent back email error:', error)
    })
}

// src/lib/session-guard.ts
// Whether this account may start a session. Runs in Better Auth's session
// hook, so it covers every way of signing in.
import prisma from '@/lib/prisma'

export type SignInBlock = 'ACCOUNT_DEACTIVATED' | 'COMPANY_SUSPENDED'

export async function getSignInBlock(
  userId: string
): Promise<SignInBlock | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      deactivatedAt: true,
      customerCompany: { select: { status: true } }
    }
  })
  if (user?.deactivatedAt) return 'ACCOUNT_DEACTIVATED'
  if (user?.customerCompany?.status === 'suspended') return 'COMPANY_SUSPENDED'
  return null
}

/** Signs out everyone in a company, e.g. when it is suspended */
export async function endCompanySessions(companyId: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { user: { customerCompanyId: companyId } }
  })
}

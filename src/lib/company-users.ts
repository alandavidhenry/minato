// A company's own users as its admin manages them. Who may change whom is
// decided by company-user-rules.ts; every query here is scoped to one company.
import type { CompanyAccess } from '@/lib/access'
import type { UserActor } from '@/lib/company-user-rules'
import { sendUserInvitation } from '@/lib/email'
import { createResetToken } from '@/lib/password-reset'
import prisma from '@/lib/prisma'

export const INVITE_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000
const MAX_NAME = 100
const MAX_EMAIL = 254
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/

export const INVALID = 'Invalid request'

export interface CompanyUser {
  id: string
  displayName: string
  email: string | null
  role: string
  jobRole: string | null
  lineManagerId: string | null
  companyPermissions: string[]
  deactivatedAt: string | null
  /** Has an email but has not set a password yet */
  invitePending: boolean
}

const USER_SELECT = {
  id: true,
  displayName: true,
  email: true,
  role: true,
  jobRole: true,
  lineManagerId: true,
  companyPermissions: true,
  deactivatedAt: true,
  accounts: {
    where: { providerId: 'credential' },
    select: { password: true }
  }
} as const

interface UserRow extends Omit<CompanyUser, 'deactivatedAt' | 'invitePending'> {
  deactivatedAt: Date | null
  accounts: { password: string | null }[]
}

function toCompanyUser({ accounts, ...user }: UserRow): CompanyUser {
  return {
    ...user,
    deactivatedAt: user.deactivatedAt?.toISOString() ?? null,
    invitePending: !!user.email && !accounts.some((a) => a.password)
  }
}

export function toActor(access: CompanyAccess): UserActor {
  return {
    id: access.user.id,
    isCompanyAdmin: access.isCompanyAdmin,
    permissions: access.permissions
  }
}

export async function listCompanyUsers(
  companyId: string,
  includeDeactivated: boolean
): Promise<CompanyUser[]> {
  const users = await prisma.user.findMany({
    where: {
      customerCompanyId: companyId,
      ...(!includeDeactivated && { deactivatedAt: null })
    },
    select: USER_SELECT,
    orderBy: { displayName: 'asc' }
  })
  return users.map(toCompanyUser)
}

/** Null both for a missing user and for another company's */
export async function findCompanyUser(
  companyId: string,
  id: string
): Promise<CompanyUser | null> {
  const user = await prisma.user.findFirst({
    where: { id, customerCompanyId: companyId },
    select: USER_SELECT
  })
  return user ? toCompanyUser(user) : null
}

/** A line manager must be an active user of the same company with an email */
export async function isValidLineManager(
  companyId: string,
  id: string
): Promise<boolean> {
  const manager = await prisma.user.findFirst({
    where: {
      id,
      customerCompanyId: companyId,
      deactivatedAt: null,
      email: { not: null }
    },
    select: { id: true }
  })
  return manager !== null
}

/** Active kiosk workers whose notices go to this person */
export async function getKioskReports(managerId: string): Promise<string[]> {
  const reports = await prisma.user.findMany({
    where: { lineManagerId: managerId, email: null, deactivatedAt: null },
    select: { displayName: true },
    orderBy: { displayName: 'asc' }
  })
  return reports.map((report) => report.displayName)
}

export async function isEmailTaken(email: string): Promise<boolean> {
  const existing = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true }
  })
  return existing !== null
}

/** Emails a set-password link. False when it could not be sent. */
export async function sendInvitation(
  companyId: string,
  user: { email: string; displayName: string }
): Promise<boolean> {
  try {
    const company = await prisma.customerCompany.findUnique({
      where: { id: companyId },
      select: { name: true }
    })
    const token = await createResetToken(user.email, INVITE_EXPIRY_MS)
    await sendUserInvitation(
      { email: user.email, name: user.displayName },
      company?.name ?? 'your company',
      `${process.env.BETTER_AUTH_URL}/auth/reset-password?token=${token}&invite=1`
    )
    return true
  } catch (error) {
    // The message only: the error may carry the email body and its link
    console.error(
      'Error sending invitation:',
      error instanceof Error ? error.name : 'unknown error'
    )
    return false
  }
}

export function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

/** A trimmed name, or null when missing or too long */
export function parseName(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const name = value.trim()
  return name && name.length <= MAX_NAME ? name : null
}

/** Trimmed text or null when left blank; undefined when it is not valid */
export function parseOptionalText(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (text.length > MAX_NAME) return undefined
  return text || null
}

/** Lowercased email or null when left blank; undefined when it is not valid */
export function parseEmail(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') return undefined
  const email = value.trim().toLowerCase()
  if (!email) return null
  return email.length <= MAX_EMAIL && EMAIL_RE.test(email) ? email : undefined
}

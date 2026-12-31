import { randomUUID } from 'crypto'

import bcrypt from 'bcryptjs'

import { Prisma } from '@/generated/prisma/client'

import { DEFAULT_RENEWAL_LEAD_DAYS } from './completion-validity'
import { DEFAULT_COMPLETION_RETENTION_YEARS } from './data-retention'
import prisma from './prisma'
import { DEFAULT_REVIEW_MONTHS } from './review-dates'

export interface ProfilePermissions {
  canEditDisplayName: boolean
  canEditEmail: boolean
  canEditJobRole: boolean
}

export const DEFAULT_PROFILE_PERMISSIONS: ProfilePermissions = {
  canEditDisplayName: true,
  canEditEmail: true,
  canEditJobRole: true
}

export interface UserData {
  id: string
  email: string | null
  displayName: string
  role: string
  jobRole: string | null
  lineManagerId: string | null
  employeeNumber: string | null
  dateOfBirth: string | null
  createdAt: string
  customerCompanyId: string | null
  deactivatedAt: string | null
}

type PrismaUser = {
  id: string
  email: string | null
  displayName: string
  role: string
  jobRole: string | null
  lineManagerId: string | null
  employeeNumber: string | null
  dateOfBirth: Date | null
  createdAt: Date
  customerCompanyId: string | null
  deactivatedAt: Date | null
}

function toUserData(user: PrismaUser): UserData {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    jobRole: user.jobRole,
    lineManagerId: user.lineManagerId,
    employeeNumber: user.employeeNumber,
    dateOfBirth: user.dateOfBirth
      ? user.dateOfBirth.toISOString().slice(0, 10)
      : null,
    createdAt: user.createdAt.toISOString(),
    customerCompanyId: user.customerCompanyId,
    deactivatedAt: user.deactivatedAt?.toISOString() ?? null
  }
}

export async function createUser({
  email,
  password,
  displayName,
  role = 'Customer User',
  jobRole,
  customerCompanyId,
  lineManagerId
}: {
  email?: string
  password?: string
  displayName: string
  role?: string
  jobRole?: string
  customerCompanyId?: string
  lineManagerId?: string
}): Promise<UserData | null> {
  try {
    if (email) {
      const existing = await prisma.user.findUnique({ where: { email } })
      if (existing) return null
    }

    const user = await prisma.user.create({
      data: {
        email: email ?? null,
        displayName,
        role,
        jobRole: jobRole ?? null,
        customerCompanyId,
        lineManagerId: lineManagerId ?? null
      }
    })

    if (password) {
      await writeCredentialHash(user.id, await bcrypt.hash(password, 10))
    }

    return toUserData(user)
  } catch (error) {
    console.error('Error creating user:', error)
    return null
  }
}

// Credentials live in Better Auth's Account table (providerId "credential",
// accountId = userId). Sign-in itself is handled by Better Auth (src/lib/auth.ts).
const CREDENTIAL_PROVIDER = 'credential'

async function readCredentialHash(userId: string): Promise<string | null> {
  const account = await prisma.account.findFirst({
    where: { userId, providerId: CREDENTIAL_PROVIDER },
    select: { password: true }
  })
  return account?.password ?? null
}

async function writeCredentialHash(
  userId: string,
  passwordHash: string
): Promise<void> {
  const updated = await prisma.account.updateMany({
    where: { userId, providerId: CREDENTIAL_PROVIDER },
    data: { password: passwordHash }
  })
  if (updated.count === 0) {
    await prisma.account.create({
      data: {
        id: randomUUID(),
        accountId: userId,
        providerId: CREDENTIAL_PROVIDER,
        userId,
        password: passwordHash
      }
    })
  }
}

// True when the user can sign in with a password. False for no-email workers.
export async function hasCredentialPassword(userId: string): Promise<boolean> {
  return (await readCredentialHash(userId)) !== null
}

// Confirms a logged-in user's own password, e.g. before a sign-off (P8
// hardening) as a guard against an unlocked/shared device. False for
// no-email workers, who have no password.
export async function verifyPasswordById(
  userId: string,
  password: string
): Promise<boolean> {
  try {
    const hash = await readCredentialHash(userId)
    if (!hash) return false
    return bcrypt.compare(password, hash)
  } catch (error) {
    console.error('Error verifying password:', error)
    return false
  }
}

export async function getUserByEmail(email: string): Promise<UserData | null> {
  try {
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) return null
    return toUserData(user)
  } catch (error) {
    console.error('Error getting user:', error)
    return null
  }
}

export async function getUserById(id: string): Promise<UserData | null> {
  try {
    const user = await prisma.user.findUnique({ where: { id } })
    if (!user) return null
    return toUserData(user)
  } catch (error) {
    console.error('Error getting user:', error)
    return null
  }
}

export async function getAllUsers(): Promise<UserData[]> {
  try {
    const users = await prisma.user.findMany()
    return users.map(toUserData)
  } catch (error) {
    console.error('Error getting all users:', error)
    return []
  }
}

export async function getUsersByCompany(
  customerCompanyId: string
): Promise<UserData[]> {
  try {
    const users = await prisma.user.findMany({
      where: { customerCompanyId },
      orderBy: { displayName: 'asc' }
    })
    return users.map(toUserData)
  } catch (error) {
    console.error('Error getting users by company:', error)
    return []
  }
}

export async function getNoEmailUsersByCompany(
  customerCompanyId: string
): Promise<UserData[]> {
  try {
    const users = await prisma.user.findMany({
      where: { customerCompanyId, email: null },
      orderBy: { displayName: 'asc' }
    })
    return users.map(toUserData)
  } catch (error) {
    console.error('Error getting no-email users by company:', error)
    return []
  }
}

export async function updateUser(
  id: string,
  updates: Partial<
    Omit<UserData, 'id' | 'email' | 'createdAt' | 'deactivatedAt'>
  >
): Promise<boolean> {
  try {
    if (updates.customerCompanyId !== undefined) {
      // Access and line manager belong to the company the person is leaving
      await prisma.user.updateMany({
        where: { id, NOT: { customerCompanyId: updates.customerCompanyId } },
        data: { companyPermissions: [], lineManagerId: null }
      })
    }
    await prisma.user.update({
      where: { id },
      data: {
        ...(updates.displayName !== undefined && {
          displayName: updates.displayName
        }),
        ...(updates.role !== undefined && { role: updates.role }),
        ...(updates.jobRole !== undefined && { jobRole: updates.jobRole }),
        ...(updates.customerCompanyId !== undefined && {
          customerCompanyId: updates.customerCompanyId
        }),
        ...(updates.lineManagerId !== undefined && {
          lineManagerId: updates.lineManagerId
        }),
        ...(updates.employeeNumber !== undefined && {
          employeeNumber: updates.employeeNumber
        }),
        ...(updates.dateOfBirth !== undefined && {
          dateOfBirth: updates.dateOfBirth
            ? new Date(updates.dateOfBirth)
            : null
        })
      }
    })
    return true
  } catch (error) {
    console.error('Error updating user:', error)
    return false
  }
}

/** Disabling signs the person out at once. Signed records are kept. */
export async function setUserActive(
  id: string,
  active: boolean
): Promise<boolean> {
  try {
    const { email } = await prisma.user.update({
      where: { id },
      data: { deactivatedAt: active ? null : new Date() },
      select: { email: true }
    })
    if (!active) {
      await prisma.session.deleteMany({ where: { userId: id } })
      // An outstanding link must not set a password
      if (email) await prisma.passwordReset.deleteMany({ where: { email } })
    }
    return true
  } catch (error) {
    console.error('Error changing account status:', error)
    return false
  }
}

export async function deleteUser(id: string): Promise<boolean> {
  try {
    await prisma.user.delete({ where: { id } })
    return true
  } catch (error) {
    console.error('Error deleting user:', error)
    return false
  }
}

export async function changePassword(
  id: string,
  newPassword: string
): Promise<boolean> {
  try {
    await writeCredentialHash(id, await bcrypt.hash(newPassword, 10))
    // A reset must end any session that was signed in with the old password.
    await prisma.session.deleteMany({ where: { userId: id } })
    return true
  } catch (error) {
    console.error('Error changing password:', error)
    return false
  }
}

function parsePermissions(raw: unknown): ProfilePermissions {
  const stored = (raw ?? {}) as Partial<ProfilePermissions>
  return {
    canEditDisplayName: stored.canEditDisplayName ?? true,
    canEditEmail: stored.canEditEmail ?? true,
    canEditJobRole: stored.canEditJobRole ?? true
  }
}

export async function getProfilePermissions(
  userId: string
): Promise<ProfilePermissions> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { tenant: true }
    })
    return parsePermissions(user?.tenant?.profilePermissions)
  } catch {
    return { ...DEFAULT_PROFILE_PERMISSIONS }
  }
}

export async function getTenantProfilePermissions(
  tenantId: string
): Promise<ProfilePermissions> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } })
    return parsePermissions(tenant?.profilePermissions)
  } catch {
    return { ...DEFAULT_PROFILE_PERMISSIONS }
  }
}

export async function updateProfilePermissions(
  tenantId: string,
  permissions: Partial<ProfilePermissions>
): Promise<boolean> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } })
    const merged = parsePermissions({
      ...((tenant?.profilePermissions as Partial<ProfilePermissions>) ?? {}),
      ...permissions
    })
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        profilePermissions: merged as unknown as Prisma.InputJsonValue
      }
    })
    return true
  } catch {
    return false
  }
}

// Resolves the tenant an admin acts on behalf of: the admin's own tenantId
// if set, otherwise the single tenant row (this app is single-tenant today).
export async function getAdminTenantId(
  adminUserId: string
): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: adminUserId },
    select: { tenantId: true }
  })
  if (user?.tenantId) return user.tenantId
  const tenant = await prisma.tenant.findFirst({ select: { id: true } })
  return tenant?.id ?? null
}

export async function getCompletionRetentionYears(
  tenantId: string
): Promise<number> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } })
    return (
      tenant?.completionRetentionYears ?? DEFAULT_COMPLETION_RETENTION_YEARS
    )
  } catch {
    return DEFAULT_COMPLETION_RETENTION_YEARS
  }
}

export async function updateCompletionRetentionYears(
  tenantId: string,
  years: number
): Promise<boolean> {
  try {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { completionRetentionYears: years }
    })
    return true
  } catch {
    return false
  }
}

export async function getRenewalLeadDays(tenantId: string): Promise<number> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } })
    return tenant?.renewalLeadDays ?? DEFAULT_RENEWAL_LEAD_DAYS
  } catch {
    return DEFAULT_RENEWAL_LEAD_DAYS
  }
}

export async function updateRenewalLeadDays(
  tenantId: string,
  days: number
): Promise<boolean> {
  try {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { renewalLeadDays: days }
    })
    return true
  } catch {
    return false
  }
}

// Lead time for a customer company's tenant; falls back to the single tenant
// row (this app is single-tenant today) and then the default.
export async function getRenewalLeadDaysForCompany(
  customerCompanyId: string | null
): Promise<number> {
  try {
    const company = customerCompanyId
      ? await prisma.customerCompany.findUnique({
          where: { id: customerCompanyId },
          select: { tenant: { select: { renewalLeadDays: true } } }
        })
      : null
    if (company?.tenant) return company.tenant.renewalLeadDays
    const tenant = await prisma.tenant.findFirst({
      select: { renewalLeadDays: true }
    })
    return tenant?.renewalLeadDays ?? DEFAULT_RENEWAL_LEAD_DAYS
  } catch {
    return DEFAULT_RENEWAL_LEAD_DAYS
  }
}

export async function updateUserProfile(
  userId: string,
  updates: {
    displayName?: string
    email?: string
    jobRole?: string | null
    currentPassword?: string
    newPassword?: string
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) return { success: false, error: 'USER_NOT_FOUND' }

    const data: Record<string, unknown> = {}

    let newPasswordHash: string | null = null
    if (updates.newPassword) {
      const currentHash = await readCredentialHash(userId)
      if (!currentHash || !updates.currentPassword) {
        return { success: false, error: 'WRONG_PASSWORD' }
      }
      const match = await bcrypt.compare(updates.currentPassword, currentHash)
      if (!match) return { success: false, error: 'WRONG_PASSWORD' }
      newPasswordHash = await bcrypt.hash(updates.newPassword, 10)
    }

    if (updates.email !== undefined && updates.email !== user.email) {
      const taken = await prisma.user.findUnique({
        where: { email: updates.email }
      })
      if (taken) return { success: false, error: 'EMAIL_TAKEN' }
      if (user.email) {
        await prisma.passwordReset.deleteMany({ where: { email: user.email } })
      }
      data.email = updates.email
    }

    if (updates.displayName !== undefined)
      data.displayName = updates.displayName
    if (updates.jobRole !== undefined) data.jobRole = updates.jobRole

    if (Object.keys(data).length > 0) {
      await prisma.user.update({ where: { id: userId }, data })
    }
    // Keeps the current session: the user is changing their own password.
    if (newPasswordHash) await writeCredentialHash(userId, newPasswordHash)

    return { success: true }
  } catch (error) {
    console.error('Error updating user profile:', error)
    return { success: false, error: 'DB_ERROR' }
  }
}

// Resolves a list of users to email recipients, routing no-email users to their
// line manager. Deduplicates by email so one manager only gets one notification
// even if they manage multiple no-email workers in the same batch.
export async function resolveEmailRecipients(
  users: UserData[]
): Promise<{ email: string; name: string }[]> {
  // Deactivated people get nothing, directly or through their line manager
  const active = users.filter((u) => !u.deactivatedAt)
  const emailUsers = active.filter((u) => u.email)
  const noEmailUsers = active.filter((u) => !u.email && u.lineManagerId)

  const managerIds = [...new Set(noEmailUsers.map((u) => u.lineManagerId!))]
  const managers = await Promise.all(managerIds.map((id) => getUserById(id)))
  const managerMap = new Map(
    managers.filter((m) => m && !m.deactivatedAt).map((m) => [m!.id, m!])
  )

  const recipients: { email: string; name: string }[] = [
    ...emailUsers.map((u) => ({ email: u.email!, name: u.displayName })),
    ...(noEmailUsers
      .map((u) => {
        const manager = managerMap.get(u.lineManagerId!)
        return manager?.email
          ? { email: manager.email, name: manager.displayName }
          : null
      })
      .filter(Boolean) as { email: string; name: string }[])
  ]

  const seen = new Set<string>()
  return recipients.filter((r) => {
    if (seen.has(r.email)) return false
    seen.add(r.email)
    return true
  })
}

export async function getReviewPeriodMonths(tenantId: string): Promise<number> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } })
    return tenant?.reviewPeriodMonths ?? DEFAULT_REVIEW_MONTHS
  } catch {
    return DEFAULT_REVIEW_MONTHS
  }
}

export async function updateReviewPeriodMonths(
  tenantId: string,
  months: number
): Promise<boolean> {
  try {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { reviewPeriodMonths: months }
    })
    return true
  } catch {
    return false
  }
}

// Default review period for a new template owned by a company (or the tenant
// library when null): the company's own override, else its tenant's default,
// else the single tenant row, else the built-in default.
export async function getReviewPeriodMonthsForCompany(
  customerCompanyId: string | null
): Promise<number> {
  try {
    const company = customerCompanyId
      ? await prisma.customerCompany.findUnique({
          where: { id: customerCompanyId },
          select: {
            reviewPeriodMonths: true,
            tenant: { select: { reviewPeriodMonths: true } }
          }
        })
      : null
    if (company?.reviewPeriodMonths) return company.reviewPeriodMonths
    if (company?.tenant) return company.tenant.reviewPeriodMonths
    const tenant = await prisma.tenant.findFirst({
      select: { reviewPeriodMonths: true }
    })
    return tenant?.reviewPeriodMonths ?? DEFAULT_REVIEW_MONTHS
  } catch {
    return DEFAULT_REVIEW_MONTHS
  }
}

// The company's own override only (null = inherits the tenant default)
export async function getCompanyReviewPeriodMonths(
  customerCompanyId: string
): Promise<number | null> {
  try {
    const company = await prisma.customerCompany.findUnique({
      where: { id: customerCompanyId },
      select: { reviewPeriodMonths: true }
    })
    return company?.reviewPeriodMonths ?? null
  } catch {
    return null
  }
}

export async function updateCompanyReviewPeriodMonths(
  customerCompanyId: string,
  months: number | null
): Promise<boolean> {
  try {
    await prisma.customerCompany.update({
      where: { id: customerCompanyId },
      data: { reviewPeriodMonths: months }
    })
    return true
  } catch {
    return false
  }
}

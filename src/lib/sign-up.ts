// Self-serve sign-up: a new company and its first Customer Admin. No password
// is taken on the form. The emailed link sets it, which proves who owns the
// address, so nobody can prepare an account for someone else's email.
import type { DraftSignUp } from '@/types/sign-up'

import { buildCompanyFolderPath } from './company-folder'
import {
  asObject,
  INVITE_EXPIRY_MS,
  parseEmail,
  parseName
} from './company-users'
import { sendAlreadyRegistered, sendSignUpLink } from './email'
import { createResetToken } from './password-reset'
import prisma from './prisma'

const ABANDONED_AFTER_MS = 7 * 24 * 60 * 60 * 1000

export function isSignUpEnabled(): boolean {
  return process.env.SIGNUP_ENABLED === 'true'
}

/** The checked form, or why it was refused */
export function parseSignUp(value: unknown): DraftSignUp | { error: string } {
  const body = asObject(value)
  const displayName = parseName(body?.displayName)
  const companyName = parseName(body?.companyName)
  const email = parseEmail(body?.email)
  if (!displayName) return { error: 'Enter your name' }
  if (!email) return { error: 'Enter a valid email address' }
  if (!companyName) return { error: 'Enter your company name' }
  if (body?.acceptTerms !== true)
    return { error: 'Accept the terms to sign up' }
  return { displayName, companyName, email }
}

function findByEmail(email: string) {
  return prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: {
      email: true,
      displayName: true,
      deactivatedAt: true,
      accounts: {
        where: { providerId: 'credential', password: { not: null } },
        select: { id: true }
      }
    }
  })
}

async function createAccount(signUp: DraftSignUp): Promise<void> {
  const tenant = await prisma.tenant.findFirst({ select: { id: true } })
  await prisma.customerCompany.create({
    data: {
      name: signUp.companyName,
      folderPath: buildCompanyFolderPath(signUp.companyName),
      plan: 'trial',
      termsAcceptedAt: new Date(),
      tenantId: tenant?.id,
      users: {
        create: {
          email: signUp.email,
          displayName: signUp.displayName,
          role: 'Customer Admin'
        }
      }
    }
  })
}

/**
 * Always ends in one email to that address: a link to set a password, or a
 * note that it already has an account. The caller shows the same message
 * either way.
 */
export async function signUp(details: DraftSignUp): Promise<void> {
  const baseUrl = process.env.BETTER_AUTH_URL ?? ''
  let user = await findByEmail(details.email)

  if (!user) {
    try {
      await createAccount(details)
    } catch (error) {
      // The same address signed up a moment ago
      if ((error as { code?: string }).code !== 'P2002') throw error
    }
    user = await findByEmail(details.email)
  }
  if (!user?.email) throw new Error('Sign-up could not be saved')

  const recipient = { email: user.email, name: user.displayName }
  if (user.accounts.length > 0 || user.deactivatedAt) {
    await sendAlreadyRegistered(recipient, baseUrl)
    return
  }
  const token = await createResetToken(user.email, INVITE_EXPIRY_MS)
  await sendSignUpLink(
    recipient,
    `${baseUrl}/auth/reset-password?token=${token}&invite=1`
  )
}

/**
 * Removes sign-ups nobody finished within 7 days, so personal data is not kept
 * for no reason. Only companies from the sign-up form that hold nothing at all.
 */
export async function deleteAbandonedSignUps(
  now = new Date()
): Promise<number> {
  const companies = await prisma.customerCompany.findMany({
    where: {
      termsAcceptedAt: { lt: new Date(now.getTime() - ABANDONED_AFTER_MS) },
      assignments: { none: {} },
      ownedTemplates: { none: {} },
      aiGenerations: { none: {} },
      users: { every: { accounts: { none: {} }, completions: { none: {} } } }
    },
    select: { id: true, users: { select: { email: true } } }
  })

  let removed = 0
  for (const { id, users } of companies) {
    const emails = users.flatMap((user) => user.email ?? [])
    try {
      await prisma.$transaction([
        prisma.passwordReset.deleteMany({ where: { email: { in: emails } } }),
        prisma.user.deleteMany({
          where: { customerCompanyId: id, accounts: { none: {} } }
        }),
        // Someone who set a password since the search is still there, so this
        // finds no empty company, fails, and undoes the lot
        prisma.customerCompany.delete({ where: { id, users: { none: {} } } })
      ])
      removed += 1
    } catch (error) {
      console.error('Abandoned sign-up not removed:', id, error)
    }
  }
  return removed
}

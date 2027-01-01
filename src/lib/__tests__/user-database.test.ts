import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  changePassword,
  createUser,
  deleteUser,
  getAdminTenantId,
  getAllUsers,
  getCompletionRetentionYears,
  getProfilePermissions,
  getRenewalLeadDays,
  getRenewalLeadDaysForCompany,
  getCompanyReviewPeriodMonths,
  getReviewPeriodMonths,
  getReviewPeriodMonthsForCompany,
  getTenantProfilePermissions,
  getUserByEmail,
  getUserById,
  resolveEmailRecipients,
  updateCompletionRetentionYears,
  updateProfilePermissions,
  updateRenewalLeadDays,
  updateCompanyReviewPeriodMonths,
  updateReviewPeriodMonths,
  setUserActive,
  updateUser,
  updateUserProfile,
  verifyPasswordById,
  type UserData
} from '../user-database'

const { mockPrisma, mockBcrypt } = vi.hoisted(() => {
  const mockPrisma = {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn()
    },
    tenant: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn()
    },
    customerCompany: {
      findUnique: vi.fn(),
      update: vi.fn()
    },
    passwordReset: {
      deleteMany: vi.fn()
    },
    account: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn()
    },
    session: {
      deleteMany: vi.fn()
    }
  }
  const mockBcrypt = {
    hash: vi.fn(),
    compare: vi.fn()
  }
  return { mockPrisma, mockBcrypt }
})

vi.mock('../prisma', () => ({ default: mockPrisma }))
vi.mock('bcryptjs', () => ({ default: mockBcrypt }))

const BASE_USER = {
  id: 'cuid_abc123',
  email: 'user@example.com',
  displayName: 'Alice',
  role: 'Customer',
  jobRole: null,
  lineManagerId: null,
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
  tenantId: null,
  customerCompanyId: null
}

const NO_EMAIL_USER = {
  ...BASE_USER,
  id: 'cuid_noemail',
  email: null,
  displayName: 'Bob (no email)',
  lineManagerId: 'cuid_manager'
}

const MANAGER_USER = {
  ...BASE_USER,
  id: 'cuid_manager',
  email: 'manager@example.com',
  displayName: 'Manager'
}

beforeEach(() => {
  vi.clearAllMocks()
  mockBcrypt.hash.mockResolvedValue('$hashed')
  mockBcrypt.compare.mockResolvedValue(false)
  mockPrisma.account.updateMany.mockResolvedValue({ count: 0 })
})

describe('createUser', () => {
  it('creates and returns the new user with email and password', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null)
    mockPrisma.user.create.mockResolvedValue(BASE_USER)

    const user = await createUser({
      email: 'user@example.com',
      password: 'secret',
      displayName: 'Alice'
    })

    expect(user).not.toBeNull()
    expect(user?.email).toBe('user@example.com')
    expect(user?.displayName).toBe('Alice')
    expect(user?.role).toBe('Customer')
    expect(mockBcrypt.hash).toHaveBeenCalledWith('secret', 10)
    expect(mockPrisma.account.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        accountId: 'cuid_abc123',
        providerId: 'credential',
        userId: 'cuid_abc123',
        password: '$hashed'
      })
    })
    expect(user?.createdAt).toBe('2024-01-01T00:00:00.000Z')
  })

  it('creates a no-email worker without password hash', async () => {
    mockPrisma.user.create.mockResolvedValue(NO_EMAIL_USER)

    const user = await createUser({
      displayName: 'Bob (no email)',
      lineManagerId: 'cuid_manager'
    })

    expect(user).not.toBeNull()
    expect(user?.email).toBeNull()
    expect(mockPrisma.account.create).not.toHaveBeenCalled()
    expect(user?.lineManagerId).toBe('cuid_manager')
    expect(mockBcrypt.hash).not.toHaveBeenCalled()
    // No email → skip duplicate check
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled()
  })

  it('returns null when the email is already taken', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(BASE_USER)

    const user = await createUser({
      email: 'user@example.com',
      password: 'secret',
      displayName: 'Alice'
    })

    expect(user).toBeNull()
    expect(mockPrisma.user.create).not.toHaveBeenCalled()
  })

  it('returns null on unexpected errors', async () => {
    mockPrisma.user.findUnique.mockRejectedValue(new Error('db error'))
    const user = await createUser({
      email: 'user@example.com',
      password: 'secret',
      displayName: 'Alice'
    })
    expect(user).toBeNull()
  })
})

describe('verifyPasswordById', () => {
  it('returns true when the password matches', async () => {
    mockPrisma.account.findFirst.mockResolvedValue({ password: '$hashed' })
    mockBcrypt.compare.mockResolvedValue(true)

    const result = await verifyPasswordById('cuid_abc123', 'secret')
    expect(result).toBe(true)
    expect(mockPrisma.account.findFirst).toHaveBeenCalledWith({
      where: { userId: 'cuid_abc123', providerId: 'credential' },
      select: { password: true }
    })
    expect(mockBcrypt.compare).toHaveBeenCalledWith('secret', '$hashed')
  })

  it('returns false when the password does not match', async () => {
    mockPrisma.account.findFirst.mockResolvedValue({ password: '$hashed' })
    mockBcrypt.compare.mockResolvedValue(false)

    const result = await verifyPasswordById('cuid_abc123', 'wrong')
    expect(result).toBe(false)
  })

  it('returns false for a user with no credential account', async () => {
    mockPrisma.account.findFirst.mockResolvedValue(null)
    const result = await verifyPasswordById('cuid_noemail', 'any')
    expect(result).toBe(false)
    expect(mockBcrypt.compare).not.toHaveBeenCalled()
  })

  it('returns false when the user does not exist', async () => {
    mockPrisma.account.findFirst.mockResolvedValue(null)
    const result = await verifyPasswordById('ghost', 'any')
    expect(result).toBe(false)
  })

  it('returns false on unexpected errors', async () => {
    mockPrisma.account.findFirst.mockRejectedValue(new Error('db error'))
    const result = await verifyPasswordById('cuid_abc123', 'secret')
    expect(result).toBe(false)
  })
})

describe('getUserByEmail', () => {
  it('returns the user when found', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(BASE_USER)

    const user = await getUserByEmail('user@example.com')

    expect(user?.email).toBe('user@example.com')
    expect(user?.displayName).toBe('Alice')
  })

  it('returns null when the user does not exist', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null)
    expect(await getUserByEmail('ghost@example.com')).toBeNull()
  })
})

describe('getUserById', () => {
  it('returns the user when found', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(BASE_USER)

    const user = await getUserById('cuid_abc123')

    expect(user?.id).toBe('cuid_abc123')
    expect(user?.email).toBe('user@example.com')
    expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' }
    })
  })

  it('returns null when the user does not exist', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null)
    expect(await getUserById('nonexistent')).toBeNull()
  })

  it('formats dateOfBirth as a YYYY-MM-DD string', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      ...BASE_USER,
      employeeNumber: 'EMP-42',
      dateOfBirth: new Date('1990-06-15T00:00:00.000Z')
    })

    const user = await getUserById('cuid_abc123')

    expect(user?.employeeNumber).toBe('EMP-42')
    expect(user?.dateOfBirth).toBe('1990-06-15')
  })
})

describe('deactivatedAt', () => {
  it('is null for an active user', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(BASE_USER)
    expect((await getUserById('cuid_abc123'))?.deactivatedAt).toBeNull()
  })

  it('is an ISO string for a deactivated user', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      ...BASE_USER,
      deactivatedAt: new Date('2026-02-03T04:05:06.000Z')
    })
    expect((await getUserById('cuid_abc123'))?.deactivatedAt).toBe(
      '2026-02-03T04:05:06.000Z'
    )
  })
})

describe('getAllUsers', () => {
  it('returns an empty array when there are no users', async () => {
    mockPrisma.user.findMany.mockResolvedValue([])
    expect(await getAllUsers()).toEqual([])
  })

  it('maps Prisma users to UserData objects', async () => {
    mockPrisma.user.findMany.mockResolvedValue([BASE_USER])

    const users = await getAllUsers()

    expect(users).toHaveLength(1)
    expect(users[0].email).toBe('user@example.com')
    expect(users[0].id).toBe('cuid_abc123')
    expect(users[0].createdAt).toBe('2024-01-01T00:00:00.000Z')
  })
})

describe('setUserActive', () => {
  it('signs a disabled person out and cancels their links', async () => {
    mockPrisma.user.update.mockResolvedValue({ email: 'a@example.com' })
    expect(await setUserActive('u1', false)).toBe(true)
    expect(mockPrisma.user.update.mock.calls.at(-1)![0].data).toEqual({
      deactivatedAt: expect.any(Date)
    })
    expect(mockPrisma.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1' }
    })
    expect(mockPrisma.passwordReset.deleteMany).toHaveBeenCalledWith({
      where: { email: 'a@example.com' }
    })
  })

  it('enables again', async () => {
    mockPrisma.user.update.mockResolvedValue({ email: null })
    expect(await setUserActive('u1', true)).toBe(true)
    expect(mockPrisma.user.update.mock.calls.at(-1)![0].data).toEqual({
      deactivatedAt: null
    })
  })
})

describe('updateUser', () => {
  it('drops access and line manager when the company changes', async () => {
    mockPrisma.user.update.mockResolvedValue(BASE_USER)
    await updateUser('u1', { customerCompanyId: 'c2' })
    expect(mockPrisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'u1', NOT: { customerCompanyId: 'c2' } },
      data: { companyPermissions: [], lineManagerId: null }
    })
  })

  it('updates the user and returns true', async () => {
    mockPrisma.user.update.mockResolvedValue({
      ...BASE_USER,
      displayName: 'Bob'
    })

    const result = await updateUser('cuid_abc123', { displayName: 'Bob' })

    expect(result).toBe(true)
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' },
      data: { displayName: 'Bob' }
    })
  })

  it('updates jobRole when provided', async () => {
    mockPrisma.user.update.mockResolvedValue({
      ...BASE_USER,
      jobRole: 'Site Manager'
    })

    const result = await updateUser('cuid_abc123', { jobRole: 'Site Manager' })

    expect(result).toBe(true)
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' },
      data: { jobRole: 'Site Manager' }
    })
  })

  it('updates lineManagerId when provided', async () => {
    mockPrisma.user.update.mockResolvedValue({
      ...BASE_USER,
      lineManagerId: 'mgr_1'
    })

    const result = await updateUser('cuid_abc123', { lineManagerId: 'mgr_1' })

    expect(result).toBe(true)
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' },
      data: { lineManagerId: 'mgr_1' }
    })
  })

  it('updates employeeNumber when provided', async () => {
    mockPrisma.user.update.mockResolvedValue({
      ...BASE_USER,
      employeeNumber: 'EMP-42'
    })

    const result = await updateUser('cuid_abc123', {
      employeeNumber: 'EMP-42'
    })

    expect(result).toBe(true)
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' },
      data: { employeeNumber: 'EMP-42' }
    })
  })

  it('updates dateOfBirth as a Date when provided', async () => {
    mockPrisma.user.update.mockResolvedValue(BASE_USER)

    const result = await updateUser('cuid_abc123', {
      dateOfBirth: '1990-01-01'
    })

    expect(result).toBe(true)
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' },
      data: { dateOfBirth: new Date('1990-01-01') }
    })
  })

  it('clears dateOfBirth when set to null', async () => {
    mockPrisma.user.update.mockResolvedValue(BASE_USER)

    const result = await updateUser('cuid_abc123', { dateOfBirth: null })

    expect(result).toBe(true)
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' },
      data: { dateOfBirth: null }
    })
  })

  it('returns false when an error occurs', async () => {
    mockPrisma.user.update.mockRejectedValue(new Error('not found'))
    expect(await updateUser('nonexistent', { role: 'Admin' })).toBe(false)
  })
})

describe('deleteUser', () => {
  it('deletes the user and returns true', async () => {
    mockPrisma.user.delete.mockResolvedValue(BASE_USER)
    const result = await deleteUser('cuid_abc123')
    expect(result).toBe(true)
    expect(mockPrisma.user.delete).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' }
    })
  })

  it('returns false when an error occurs', async () => {
    mockPrisma.user.delete.mockRejectedValue(new Error('not found'))
    expect(await deleteUser('nonexistent')).toBe(false)
  })
})

describe('changePassword', () => {
  it('hashes the new password and updates the user', async () => {
    mockBcrypt.hash.mockResolvedValue('$newhashed')
    mockPrisma.account.updateMany.mockResolvedValue({ count: 1 })

    const result = await changePassword('cuid_abc123', 'newSecret')

    expect(result).toBe(true)
    expect(mockBcrypt.hash).toHaveBeenCalledWith('newSecret', 10)
    expect(mockPrisma.account.updateMany).toHaveBeenCalledWith({
      where: { userId: 'cuid_abc123', providerId: 'credential' },
      data: { password: '$newhashed' }
    })
    // Existing sessions signed in with the old password are ended
    expect(mockPrisma.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'cuid_abc123' }
    })
  })

  it('returns false when an error occurs', async () => {
    mockPrisma.account.updateMany.mockRejectedValue(new Error('not found'))
    expect(await changePassword('nonexistent', 'pass')).toBe(false)
  })
})

// UserData-typed fixtures for resolveEmailRecipients (createdAt must be string)
const EMAIL_USER_DATA: UserData = {
  id: 'cuid_abc123',
  email: 'user@example.com',
  displayName: 'Alice',
  role: 'Customer',
  jobRole: null,
  lineManagerId: null,
  employeeNumber: null,
  dateOfBirth: null,
  createdAt: '2024-01-01T00:00:00.000Z',
  customerCompanyId: null,
  deactivatedAt: null
}

const NO_EMAIL_USER_DATA: UserData = {
  ...EMAIL_USER_DATA,
  id: 'cuid_noemail',
  email: null,
  displayName: 'Bob (no email)',
  lineManagerId: 'cuid_manager'
}

describe('resolveEmailRecipients', () => {
  it('returns email users directly', async () => {
    const result = await resolveEmailRecipients([EMAIL_USER_DATA])
    expect(result).toEqual([{ email: 'user@example.com', name: 'Alice' }])
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled()
  })

  it('routes no-email users to their line manager', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(MANAGER_USER)

    const result = await resolveEmailRecipients([NO_EMAIL_USER_DATA])

    expect(result).toHaveLength(1)
    expect(result[0].email).toBe('manager@example.com')
    expect(result[0].name).toBe('Manager')
  })

  it('deduplicates when multiple no-email users share a line manager', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(MANAGER_USER)

    const users: UserData[] = [
      { ...NO_EMAIL_USER_DATA, id: 'u1' },
      { ...NO_EMAIL_USER_DATA, id: 'u2' }
    ]
    const result = await resolveEmailRecipients(users)

    expect(result).toHaveLength(1)
    expect(result[0].email).toBe('manager@example.com')
  })

  it('skips no-email users with no line manager', async () => {
    const noManagerUser: UserData = {
      ...NO_EMAIL_USER_DATA,
      lineManagerId: null
    }
    const result = await resolveEmailRecipients([noManagerUser])
    expect(result).toHaveLength(0)
  })

  it('skips no-email users whose line manager has no email', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      ...MANAGER_USER,
      email: null
    })
    const result = await resolveEmailRecipients([NO_EMAIL_USER_DATA])
    expect(result).toHaveLength(0)
  })

  it('handles a mix of email and no-email users', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(MANAGER_USER)

    const users: UserData[] = [EMAIL_USER_DATA, NO_EMAIL_USER_DATA]
    const result = await resolveEmailRecipients(users)

    expect(result).toHaveLength(2)
    const emails = result.map((r) => r.email)
    expect(emails).toContain('user@example.com')
    expect(emails).toContain('manager@example.com')
  })
})

const BASE_TENANT = {
  id: 'tenant_1',
  name: 'Default Tenant',
  createdAt: new Date(),
  profilePermissions: null
}

describe('getProfilePermissions', () => {
  it('returns defaults when user has no tenant', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ ...BASE_USER, tenant: null })
    const p = await getProfilePermissions('cuid_abc123')
    expect(p).toEqual({
      canEditDisplayName: true,
      canEditEmail: true,
      canEditJobRole: true
    })
  })

  it('returns defaults when tenant has no profilePermissions', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      ...BASE_USER,
      tenant: { ...BASE_TENANT, profilePermissions: null }
    })
    const p = await getProfilePermissions('cuid_abc123')
    expect(p.canEditDisplayName).toBe(true)
  })

  it('returns stored permissions from tenant', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      ...BASE_USER,
      tenant: {
        ...BASE_TENANT,
        profilePermissions: {
          canEditDisplayName: false,
          canEditEmail: true,
          canEditJobRole: false
        }
      }
    })
    const p = await getProfilePermissions('cuid_abc123')
    expect(p.canEditDisplayName).toBe(false)
    expect(p.canEditEmail).toBe(true)
    expect(p.canEditJobRole).toBe(false)
  })

  it('fills in missing keys with defaults', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      ...BASE_USER,
      tenant: {
        ...BASE_TENANT,
        profilePermissions: { canEditDisplayName: false }
      }
    })
    const p = await getProfilePermissions('cuid_abc123')
    expect(p.canEditDisplayName).toBe(false)
    expect(p.canEditEmail).toBe(true)
    expect(p.canEditJobRole).toBe(true)
  })
})

describe('getTenantProfilePermissions', () => {
  it('returns defaults when tenant not found', async () => {
    mockPrisma.tenant.findUnique.mockResolvedValue(null)
    const p = await getTenantProfilePermissions('tenant_1')
    expect(p).toEqual({
      canEditDisplayName: true,
      canEditEmail: true,
      canEditJobRole: true
    })
  })

  it('returns stored permissions', async () => {
    mockPrisma.tenant.findUnique.mockResolvedValue({
      ...BASE_TENANT,
      profilePermissions: {
        canEditDisplayName: true,
        canEditEmail: false,
        canEditJobRole: true
      }
    })
    const p = await getTenantProfilePermissions('tenant_1')
    expect(p.canEditEmail).toBe(false)
  })
})

describe('updateProfilePermissions', () => {
  it('merges partial updates with existing permissions', async () => {
    mockPrisma.tenant.findUnique.mockResolvedValue({
      ...BASE_TENANT,
      profilePermissions: {
        canEditDisplayName: true,
        canEditEmail: true,
        canEditJobRole: true
      }
    })
    mockPrisma.tenant.update.mockResolvedValue(BASE_TENANT)

    const result = await updateProfilePermissions('tenant_1', {
      canEditEmail: false
    })

    expect(result).toBe(true)
    expect(mockPrisma.tenant.update).toHaveBeenCalledWith({
      where: { id: 'tenant_1' },
      data: {
        profilePermissions: {
          canEditDisplayName: true,
          canEditEmail: false,
          canEditJobRole: true
        }
      }
    })
  })

  it('returns false on error', async () => {
    mockPrisma.tenant.findUnique.mockRejectedValue(new Error('db error'))
    const result = await updateProfilePermissions('tenant_1', {
      canEditDisplayName: false
    })
    expect(result).toBe(false)
  })
})

describe('getAdminTenantId', () => {
  it("returns the admin's own tenantId when set", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tenantId: 'tenant_1' })
    const id = await getAdminTenantId('admin_1')
    expect(id).toBe('tenant_1')
    expect(mockPrisma.tenant.findFirst).not.toHaveBeenCalled()
  })

  it('falls back to the single tenant row when the admin has no tenantId', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tenantId: null })
    mockPrisma.tenant.findFirst.mockResolvedValue({ id: 'tenant_1' })
    const id = await getAdminTenantId('admin_1')
    expect(id).toBe('tenant_1')
  })

  it('returns null when no tenant exists at all', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null)
    mockPrisma.tenant.findFirst.mockResolvedValue(null)
    const id = await getAdminTenantId('admin_1')
    expect(id).toBeNull()
  })
})

describe('getCompletionRetentionYears', () => {
  it('returns the default when the tenant has no value set', async () => {
    mockPrisma.tenant.findUnique.mockResolvedValue({
      ...BASE_TENANT,
      completionRetentionYears: null
    })
    const years = await getCompletionRetentionYears('tenant_1')
    expect(years).toBe(5)
  })

  it('returns the stored value', async () => {
    mockPrisma.tenant.findUnique.mockResolvedValue({
      ...BASE_TENANT,
      completionRetentionYears: 7
    })
    const years = await getCompletionRetentionYears('tenant_1')
    expect(years).toBe(7)
  })

  it('returns the default on error', async () => {
    mockPrisma.tenant.findUnique.mockRejectedValue(new Error('db error'))
    const years = await getCompletionRetentionYears('tenant_1')
    expect(years).toBe(5)
  })
})

describe('updateCompletionRetentionYears', () => {
  it('updates the tenant and returns true', async () => {
    mockPrisma.tenant.update.mockResolvedValue(BASE_TENANT)
    const result = await updateCompletionRetentionYears('tenant_1', 7)
    expect(result).toBe(true)
    expect(mockPrisma.tenant.update).toHaveBeenCalledWith({
      where: { id: 'tenant_1' },
      data: { completionRetentionYears: 7 }
    })
  })

  it('returns false on error', async () => {
    mockPrisma.tenant.update.mockRejectedValue(new Error('db error'))
    const result = await updateCompletionRetentionYears('tenant_1', 7)
    expect(result).toBe(false)
  })
})

describe('updateUserProfile', () => {
  it('updates display name', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(BASE_USER)
    mockPrisma.user.update.mockResolvedValue({
      ...BASE_USER,
      displayName: 'Bob'
    })

    const result = await updateUserProfile('cuid_abc123', {
      displayName: 'Bob'
    })

    expect(result.success).toBe(true)
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' },
      data: { displayName: 'Bob' }
    })
  })

  it('validates current password before changing password', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(BASE_USER)
    mockPrisma.account.findFirst.mockResolvedValue({ password: '$hashed' })
    mockBcrypt.compare.mockResolvedValue(false)

    const result = await updateUserProfile('cuid_abc123', {
      currentPassword: 'wrong',
      newPassword: 'newpass'
    })

    expect(result.success).toBe(false)
    expect(result.error).toBe('WRONG_PASSWORD')
    expect(mockPrisma.user.update).not.toHaveBeenCalled()
  })

  it('changes password when current password is correct', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(BASE_USER)
    mockPrisma.account.findFirst.mockResolvedValue({ password: '$hashed' })
    mockBcrypt.compare.mockResolvedValue(true)
    mockBcrypt.hash.mockResolvedValue('$newhashed')

    const result = await updateUserProfile('cuid_abc123', {
      currentPassword: 'secret',
      newPassword: 'newSecret'
    })

    expect(result.success).toBe(true)
    expect(mockPrisma.account.updateMany).toHaveBeenCalledWith({
      where: { userId: 'cuid_abc123', providerId: 'credential' },
      data: { password: '$newhashed' }
    })
    // Self-service change keeps the current session (no session deletion)
    expect(mockPrisma.session.deleteMany).not.toHaveBeenCalled()
  })

  it('rejects email change when new email is already taken', async () => {
    mockPrisma.user.findUnique
      .mockResolvedValueOnce(BASE_USER) // initial user lookup
      .mockResolvedValueOnce({ ...BASE_USER, id: 'other_id' }) // email conflict check

    const result = await updateUserProfile('cuid_abc123', {
      email: 'taken@example.com'
    })

    expect(result.success).toBe(false)
    expect(result.error).toBe('EMAIL_TAKEN')
  })

  it('deletes password reset and updates email when email changes', async () => {
    mockPrisma.user.findUnique
      .mockResolvedValueOnce(BASE_USER) // initial user lookup
      .mockResolvedValueOnce(null) // email uniqueness check — not taken
    mockPrisma.passwordReset.deleteMany.mockResolvedValue({ count: 0 })
    mockPrisma.user.update.mockResolvedValue({
      ...BASE_USER,
      email: 'new@example.com'
    })

    const result = await updateUserProfile('cuid_abc123', {
      email: 'new@example.com'
    })

    expect(result.success).toBe(true)
    expect(mockPrisma.passwordReset.deleteMany).toHaveBeenCalledWith({
      where: { email: 'user@example.com' }
    })
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cuid_abc123' },
      data: { email: 'new@example.com' }
    })
  })

  it('returns USER_NOT_FOUND when user does not exist', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null)
    const result = await updateUserProfile('nonexistent', { displayName: 'X' })
    expect(result.success).toBe(false)
    expect(result.error).toBe('USER_NOT_FOUND')
  })

  it('returns DB_ERROR on unexpected exception', async () => {
    mockPrisma.user.findUnique.mockRejectedValue(new Error('db error'))
    const result = await updateUserProfile('cuid_abc123', {
      displayName: 'X'
    })
    expect(result.success).toBe(false)
    expect(result.error).toBe('DB_ERROR')
  })
})

describe('renewal lead time', () => {
  it('getRenewalLeadDays returns the stored value, the default, and the default on error', async () => {
    mockPrisma.tenant.findUnique.mockResolvedValue({ renewalLeadDays: 14 })
    expect(await getRenewalLeadDays('tenant_1')).toBe(14)
    mockPrisma.tenant.findUnique.mockResolvedValue(null)
    expect(await getRenewalLeadDays('tenant_1')).toBe(30)
    mockPrisma.tenant.findUnique.mockRejectedValue(new Error('db error'))
    expect(await getRenewalLeadDays('tenant_1')).toBe(30)
  })

  it('updateRenewalLeadDays updates the tenant and reports failure', async () => {
    mockPrisma.tenant.update.mockResolvedValue({})
    expect(await updateRenewalLeadDays('tenant_1', 45)).toBe(true)
    expect(mockPrisma.tenant.update).toHaveBeenCalledWith({
      where: { id: 'tenant_1' },
      data: { renewalLeadDays: 45 }
    })
    mockPrisma.tenant.update.mockRejectedValue(new Error('db error'))
    expect(await updateRenewalLeadDays('tenant_1', 45)).toBe(false)
  })

  it("getRenewalLeadDaysForCompany uses the company's tenant", async () => {
    mockPrisma.customerCompany.findUnique.mockResolvedValue({
      tenant: { renewalLeadDays: 21 }
    })
    expect(await getRenewalLeadDaysForCompany('company_1')).toBe(21)
  })

  it('getRenewalLeadDaysForCompany falls back to the single tenant, then the default', async () => {
    mockPrisma.customerCompany.findUnique.mockResolvedValue({ tenant: null })
    mockPrisma.tenant.findFirst.mockResolvedValue({ renewalLeadDays: 60 })
    expect(await getRenewalLeadDaysForCompany('company_1')).toBe(60)
    expect(await getRenewalLeadDaysForCompany(null)).toBe(60)

    mockPrisma.tenant.findFirst.mockResolvedValue(null)
    expect(await getRenewalLeadDaysForCompany('company_1')).toBe(30)
  })

  it('getRenewalLeadDaysForCompany returns the default on error', async () => {
    mockPrisma.customerCompany.findUnique.mockRejectedValue(new Error('x'))
    expect(await getRenewalLeadDaysForCompany('company_1')).toBe(30)
  })
})

describe('default template review period', () => {
  it('getReviewPeriodMonths returns the stored value, the default, and the default on error', async () => {
    mockPrisma.tenant.findUnique.mockResolvedValue({ reviewPeriodMonths: 6 })
    expect(await getReviewPeriodMonths('tenant_1')).toBe(6)
    mockPrisma.tenant.findUnique.mockResolvedValue(null)
    expect(await getReviewPeriodMonths('tenant_1')).toBe(12)
    mockPrisma.tenant.findUnique.mockRejectedValue(new Error('db error'))
    expect(await getReviewPeriodMonths('tenant_1')).toBe(12)
  })

  it('updateReviewPeriodMonths updates the tenant and reports failure', async () => {
    mockPrisma.tenant.update.mockResolvedValue({})
    expect(await updateReviewPeriodMonths('tenant_1', 24)).toBe(true)
    expect(mockPrisma.tenant.update).toHaveBeenCalledWith({
      where: { id: 'tenant_1' },
      data: { reviewPeriodMonths: 24 }
    })
    mockPrisma.tenant.update.mockRejectedValue(new Error('db error'))
    expect(await updateReviewPeriodMonths('tenant_1', 24)).toBe(false)
  })

  it("getReviewPeriodMonthsForCompany uses the company's tenant, then the single tenant, then the default", async () => {
    mockPrisma.customerCompany.findUnique.mockResolvedValue({
      tenant: { reviewPeriodMonths: 36 }
    })
    expect(await getReviewPeriodMonthsForCompany('company_1')).toBe(36)

    mockPrisma.customerCompany.findUnique.mockResolvedValue({ tenant: null })
    mockPrisma.tenant.findFirst.mockResolvedValue({ reviewPeriodMonths: 6 })
    expect(await getReviewPeriodMonthsForCompany('company_1')).toBe(6)
    expect(await getReviewPeriodMonthsForCompany(null)).toBe(6)

    mockPrisma.tenant.findFirst.mockResolvedValue(null)
    expect(await getReviewPeriodMonthsForCompany('company_1')).toBe(12)
  })

  it('getReviewPeriodMonthsForCompany returns the default on error', async () => {
    mockPrisma.customerCompany.findUnique.mockRejectedValue(new Error('x'))
    expect(await getReviewPeriodMonthsForCompany('company_1')).toBe(12)
  })
})

describe('company review period override', () => {
  it("getReviewPeriodMonthsForCompany prefers the company's own override", async () => {
    mockPrisma.customerCompany.findUnique.mockResolvedValue({
      reviewPeriodMonths: 3,
      tenant: { reviewPeriodMonths: 36 }
    })
    expect(await getReviewPeriodMonthsForCompany('company_1')).toBe(3)
  })

  it('getCompanyReviewPeriodMonths returns the override, null when unset or missing, and null on error', async () => {
    mockPrisma.customerCompany.findUnique.mockResolvedValue({
      reviewPeriodMonths: 18
    })
    expect(await getCompanyReviewPeriodMonths('company_1')).toBe(18)
    mockPrisma.customerCompany.findUnique.mockResolvedValue({
      reviewPeriodMonths: null
    })
    expect(await getCompanyReviewPeriodMonths('company_1')).toBeNull()
    mockPrisma.customerCompany.findUnique.mockResolvedValue(null)
    expect(await getCompanyReviewPeriodMonths('company_1')).toBeNull()
    mockPrisma.customerCompany.findUnique.mockRejectedValue(new Error('x'))
    expect(await getCompanyReviewPeriodMonths('company_1')).toBeNull()
  })

  it('updateCompanyReviewPeriodMonths sets or clears the override and reports failure', async () => {
    mockPrisma.customerCompany.update.mockResolvedValue({})
    expect(await updateCompanyReviewPeriodMonths('company_1', 6)).toBe(true)
    expect(mockPrisma.customerCompany.update).toHaveBeenCalledWith({
      where: { id: 'company_1' },
      data: { reviewPeriodMonths: 6 }
    })
    expect(await updateCompanyReviewPeriodMonths('company_1', null)).toBe(true)
    expect(mockPrisma.customerCompany.update).toHaveBeenLastCalledWith({
      where: { id: 'company_1' },
      data: { reviewPeriodMonths: null }
    })
    mockPrisma.customerCompany.update.mockRejectedValue(new Error('x'))
    expect(await updateCompanyReviewPeriodMonths('company_1', 6)).toBe(false)
  })
})

describe('resolveEmailRecipients and deactivated people', () => {
  const base = {
    role: 'Customer User',
    jobRole: null,
    lineManagerId: null,
    employeeNumber: null,
    dateOfBirth: null,
    createdAt: '',
    customerCompanyId: 'c',
    deactivatedAt: null
  }
  const worker = {
    ...base,
    id: 'w',
    email: null,
    displayName: 'W',
    lineManagerId: 'm'
  }

  it('skips a deactivated person and their line manager', async () => {
    mockPrisma.user.findUnique.mockClear()
    const gone = { deactivatedAt: '2024-01-01' }
    expect(
      await resolveEmailRecipients([
        { ...base, id: 'a', email: 'a@co.com', displayName: 'A', ...gone },
        { ...worker, ...gone }
      ])
    ).toEqual([])
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled()
  })

  it('skips a deactivated line manager', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      ...base,
      id: 'm',
      email: 'm@co.com',
      displayName: 'M',
      createdAt: new Date(),
      dateOfBirth: null,
      deactivatedAt: new Date()
    })
    expect(await resolveEmailRecipients([worker])).toEqual([])
  })
})

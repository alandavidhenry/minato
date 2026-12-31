// src/lib/file-access.ts
// Who may touch which stored file. Every route that takes a blob path from the
// client must check it here: a signed-in session alone proves nothing about
// which company a path belongs to.
import { isFieldVisible } from '@/lib/form-schema-utils'
import type { FormSchema } from '@/types/form-schema'
import { CUSTOMER_ROLES, UserRole } from '@/types/rbac'

export type FileAction = 'read' | 'write'

export interface FileAccessUser {
  roles: UserRole[]
}

/**
 * The path without leading or trailing slashes, or null when it could resolve
 * somewhere other than where it appears to point. '' is the storage root.
 */
export function normaliseBlobPath(path: unknown): string | null {
  if (typeof path !== 'string') return null
  const trimmed = path.trim().replace(/^\/+|\/+$/g, '')
  if (trimmed === '') return ''
  if (/[\\\0]/.test(trimmed) || /%(2e|2f|5c|00)/i.test(trimmed)) return null
  const unsafe = trimmed
    .split('/')
    .some((segment) => segment === '' || segment === '.' || segment === '..')
  return unsafe ? null : trimmed
}

/** True when path is the folder itself or anything below it */
export function isPathInside(path: unknown, folder: string): boolean {
  const target = normaliseBlobPath(path)
  const parent = normaliseBlobPath(folder)
  if (!target || !parent) return false
  return target === parent || target.startsWith(`${parent}/`)
}

function isStaff(user: FileAccessUser): boolean {
  const known = Object.values(UserRole) as string[]
  return user.roles.some(
    (role) => known.includes(role) && !CUSTOMER_ROLES.includes(role)
  )
}

/**
 * Whether the user may use the file library on this path. Customer roles have
 * no access: the library spans every company.
 */
export function canAccessPath(
  user: FileAccessUser | null | undefined,
  path: unknown,
  _action: FileAction
): boolean {
  if (!user || normaliseBlobPath(path) === null) return false
  return isStaff(user)
}

/** Where a company admin's uploaded template documents are stored */
export function companyTemplateUploadPrefix(companyId: string): string {
  return `template-uploads/company-${companyId}`
}

/**
 * Whether a company admin may set this blob path on a template: a document
 * their own company uploaded, or the path the template already has.
 */
export function isAllowedTemplateBlobPath(
  path: unknown,
  { companyId, current }: { companyId: string; current?: string | null }
): boolean {
  if (path === undefined || path === null) return true
  if (current && path === current) return true
  return isPathInside(path, companyTemplateUploadPrefix(companyId))
}

export function formUploadPrefix(assignmentId: string, userId: string): string {
  return `form-uploads/${assignmentId}/${userId}`
}

export function submissionUploadPrefix(
  assignmentId: string,
  userId: string
): string {
  return `assignment-submissions/${assignmentId}/${userId}-`
}

/** Whether a fill-and-return copy was uploaded by this signer */
export function isOwnSubmission(
  path: unknown,
  assignmentId: string,
  userId: string
): boolean {
  const target = normaliseBlobPath(path)
  return Boolean(
    target?.startsWith(submissionUploadPrefix(assignmentId, userId))
  )
}

/**
 * Labels of file fields whose blob path was not uploaded by this signer for
 * this assignment. Empty when every file is theirs.
 */
export function getForeignFileFields(
  schema: FormSchema,
  formData: Record<string, unknown>,
  assignmentId: string,
  userId: string
): string[] {
  const prefix = formUploadPrefix(assignmentId, userId)
  return schema
    .filter((field) => field.type === 'file' && isFieldVisible(field, formData))
    .filter((field) => {
      const value = formData[field.id] as
        { blobPath?: unknown } | null | undefined
      return value?.blobPath ? !isPathInside(value.blobPath, prefix) : false
    })
    .map((field) => field.label)
}

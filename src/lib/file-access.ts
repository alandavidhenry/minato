// src/lib/file-access.ts
// Who may touch which stored file. Every route that takes a blob path from the
// client must check it here: a signed-in session alone proves nothing about
// which company a path belongs to.
import { COMPLETED_FORMS_FOLDER } from '@/lib/company-folder'
import { isFieldVisible } from '@/lib/form-schema-utils'
import { trimChar } from '@/lib/trim-char'
import type { FormSchema } from '@/types/form-schema'

/**
 * read: list or open. add: put something into this folder. write: change,
 * move or delete this item itself.
 */
export type FileAction = 'read' | 'add' | 'write'

/** The part of the file library one person may use */
export interface FileScope {
  /** Company folder, or null for the whole library (owner admins) */
  root: string | null
  canRead: boolean
  canWrite: boolean
}

/**
 * The path without leading or trailing slashes, or null when it could resolve
 * somewhere other than where it appears to point. '' is the storage root.
 */
export function normaliseBlobPath(path: unknown): string | null {
  if (typeof path !== 'string') return null
  const trimmed = trimChar(path.trim(), '/')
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

/**
 * Whether this path may be used this way. Customers stay inside their company
 * folder, cannot change the folder itself, and can only read signed records.
 */
export function canAccessPath(
  scope: FileScope,
  path: unknown,
  action: FileAction
): boolean {
  const target = normaliseBlobPath(path)
  if (target === null) return false
  if (!(action === 'read' ? scope.canRead : scope.canWrite)) return false
  if (scope.root === null) return true

  const root = normaliseBlobPath(scope.root)
  if (!root || !isPathInside(target, root)) return false
  if (action === 'read') return true
  if (action === 'write' && target === root) return false
  return !isPathInside(target, `${root}/${COMPLETED_FORMS_FOLDER}`)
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

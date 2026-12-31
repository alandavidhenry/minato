import { canAccessPath, normaliseBlobPath } from '@/lib/file-access'
import type { FileAction, FileScope } from '@/lib/file-access'

/**
 * canAccessPath, plus two checks for customers. Storage is handed the raw
 * string, so it must already be in the form that was checked, and folder
 * markers are not theirs to change.
 */
export function allows(
  scope: FileScope,
  path: unknown,
  action: FileAction
): boolean {
  if (!canAccessPath(scope, path, action)) return false
  if (scope.root === null) return true
  if (typeof path !== 'string' || path !== normaliseBlobPath(path)) return false
  return action === 'read' || path.split('/').pop() !== '.folder'
}

export function parentOf(path: string): string {
  return path.slice(0, Math.max(path.lastIndexOf('/'), 0))
}

/** A new item at this path: the folder must take it and the path be writable */
export function allowsNew(scope: FileScope, path: string): boolean {
  return allows(scope, path, 'write') && allows(scope, parentOf(path), 'add')
}

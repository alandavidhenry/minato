// Turns the ?path= of a company library into a storage path, so the company
// folder never has to appear in a URL
import { COMPLETED_FORMS_FOLDER } from '@/lib/company-folder'
import { isPathInside, normaliseBlobPath } from '@/lib/file-access'

/** The storage path a relative path points at, or null when it is unsafe */
export function resolveLibraryPath(
  rootPath: string,
  relative: string | string[] | undefined
): string | null {
  const clean = normaliseBlobPath(relative ?? '')
  if (clean === null) return null
  return [rootPath, clean].filter(Boolean).join('/')
}

export function isSignedRecordsPath(path: string, rootPath: string): boolean {
  return isPathInside(path, `${rootPath}/${COMPLETED_FORMS_FOLDER}`)
}

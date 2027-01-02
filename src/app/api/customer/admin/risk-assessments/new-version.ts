import { createAssignmentsForNewVersion } from '@/lib/assignments'
import { notifyNewVersionAssignments } from '@/lib/version-notifications'

/** Asks the workers who had the old version to sign the new one */
export async function reassignNewVersion(
  id: string,
  result: { title: string; version: number; isNewVersion: boolean }
): Promise<number> {
  if (!result.isNewVersion) return 0
  const assignments = await createAssignmentsForNewVersion(id, result.version)
  notifyNewVersionAssignments(assignments, result.title)
  return assignments.length
}

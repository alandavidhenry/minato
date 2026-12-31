// Emails the people given an assignment by a new template version
import type { AssignmentData } from '@/lib/assignments'
import { sendAssignmentNotification } from '@/lib/email'
import {
  getUserById,
  getUsersByCompany,
  resolveEmailRecipients
} from '@/lib/user-database'

/** Fire-and-forget: email errors never affect the request */
export function notifyNewVersionAssignments(
  assignments: AssignmentData[],
  title: string
): void {
  Promise.all(
    assignments.map(async (assignment) => {
      const roles = Array.isArray(assignment.targetJobRoles)
        ? assignment.targetJobRoles
        : null
      const users = assignment.userId
        ? await getUserById(assignment.userId).then((u) => (u ? [u] : []))
        : await getUsersByCompany(assignment.customerCompanyId).then((list) =>
            list.filter((u) => {
              if (!roles || roles.length === 0) return true
              if (!u.jobRole) return true
              return roles.includes(u.jobRole)
            })
          )
      if (users.length === 0) return
      const recipients = await resolveEmailRecipients(users)
      if (recipients.length === 0) return
      return sendAssignmentNotification(
        recipients,
        title,
        assignment.dueDate,
        process.env.BETTER_AUTH_URL ?? ''
      )
    })
  ).catch((err: unknown) => {
    console.error('Version publish notification error:', err)
  })
}

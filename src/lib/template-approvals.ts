import type { Prisma } from '@/generated/prisma/client'
import type { DocumentTemplateCategory } from '@/types/document-template'
import { ADMIN_ROLES } from '@/types/rbac'
import type {
  TemplateApprovalFailure,
  TemplateChangeKind,
  TemplateVersionChangePayload
} from '@/types/template-approval'

import {
  createAssignmentsForNewVersion,
  type AssignmentData
} from './assignments'
import { publishNewTemplateVersion } from './document-templates'
import { sendAssignmentNotification } from './email'
import prisma from './prisma'
import {
  getUserById,
  getUsersByCompany,
  resolveEmailRecipients
} from './user-database'

// Reviewers are consultancy staff with an admin role, flagged in Settings.
const staffAdminWhere = {
  customerCompanyId: null,
  role: { in: [...ADMIN_ROLES] as string[] }
}

export interface ReviewerCandidate {
  id: string
  displayName: string
  email: string | null
  canReviewTemplates: boolean
}

// Every staff admin, with whether they are currently a template reviewer.
export async function listReviewerCandidates(): Promise<ReviewerCandidate[]> {
  const users = await prisma.user.findMany({
    where: staffAdminWhere,
    orderBy: { displayName: 'asc' }
  })
  return users.map((u) => ({
    id: u.id,
    displayName: u.displayName,
    email: u.email,
    canReviewTemplates: u.canReviewTemplates
  }))
}

// The reviewers an admin can pick from the create/publish dropdown.
export async function listTemplateReviewers(): Promise<
  { id: string; displayName: string }[]
> {
  const users = await prisma.user.findMany({
    where: { ...staffAdminWhere, canReviewTemplates: true },
    orderBy: { displayName: 'asc' },
    select: { id: true, displayName: true }
  })
  return users
}

// True only when every id is a staff admin (eligible to be flagged as a reviewer).
export async function areStaffAdmins(userIds: string[]): Promise<boolean> {
  const unique = [...new Set(userIds)]
  const count = await prisma.user.count({
    where: { ...staffAdminWhere, id: { in: unique } }
  })
  return count === unique.length
}

// Replaces the reviewer list: flags exactly the given staff admins.
export async function setTemplateReviewerIds(
  reviewerIds: string[]
): Promise<boolean> {
  try {
    await prisma.$transaction([
      prisma.user.updateMany({
        where: staffAdminWhere,
        data: { canReviewTemplates: false }
      }),
      prisma.user.updateMany({
        where: { ...staffAdminWhere, id: { in: reviewerIds } },
        data: { canReviewTemplates: true }
      })
    ])
    return true
  } catch (error) {
    console.error('Error saving template reviewers:', error)
    return false
  }
}

// True only when every id is a currently flagged reviewer.
export async function areEligibleReviewers(
  reviewerIds: string[]
): Promise<boolean> {
  const unique = [...new Set(reviewerIds)]
  if (unique.length === 0) return false
  const count = await prisma.user.count({
    where: { ...staffAdminWhere, canReviewTemplates: true, id: { in: unique } }
  })
  return count === unique.length
}

// Nested create input for a change request, used inside a template create or
// a version-publish so the request and the pending status are written together.
export function changeRequestCreateInput({
  kind,
  reviewerIds,
  requestedById,
  payload
}: {
  kind: TemplateChangeKind
  reviewerIds: string[]
  requestedById: string | null
  payload?: TemplateVersionChangePayload
}) {
  return {
    create: {
      kind,
      requestedById,
      ...(payload !== undefined && {
        payload: payload as unknown as Prisma.InputJsonValue
      }),
      reviewers: {
        create: [...new Set(reviewerIds)].map((reviewerId) => ({ reviewerId }))
      }
    }
  }
}

// Maps the publish-version request body onto publishNewTemplateVersion params.
// Only keys actually present in the updates are applied (formSchema/questions
// may be explicitly null).
export function toVersionPublishParams(
  payload: TemplateVersionChangePayload,
  publishedBy: string
) {
  const updates = payload.updates
  return {
    changeReason: payload.changeReason,
    publishedBy,
    title: updates.title as string | undefined,
    description: updates.description as string | undefined,
    blobPath: updates.blobPath as string | undefined,
    category: updates.category as DocumentTemplateCategory | undefined,
    ...('formSchema' in updates && {
      formSchema: updates.formSchema as never
    }),
    ...('questions' in updates && { questions: updates.questions as never }),
    sourceDocBlobPath: updates.sourceDocBlobPath as string | undefined,
    sourceDocOriginalBlobPath: updates.sourceDocOriginalBlobPath as
      string | undefined,
    sourceDocFileName: updates.sourceDocFileName as string | undefined
  }
}

// Queues a new version for review instead of publishing it. Fails when the
// template already has a change awaiting review.
export async function submitVersionChange({
  templateId,
  payload,
  reviewerIds,
  requestedById
}: {
  templateId: string
  payload: TemplateVersionChangePayload
  reviewerIds: string[]
  requestedById: string
}): Promise<'submitted' | 'not-found' | 'already-pending' | 'failed'> {
  try {
    const template = await prisma.documentTemplate.findUnique({
      where: { id: templateId },
      select: { approvalStatus: true }
    })
    if (!template) return 'not-found'
    if (template.approvalStatus === 'pending-review') return 'already-pending'

    await prisma.documentTemplate.update({
      where: { id: templateId },
      data: {
        approvalStatus: 'pending-review',
        changeRequests: {
          create: changeRequestCreateInput({
            kind: 'new-version',
            reviewerIds,
            requestedById,
            payload
          }).create
        }
      }
    })
    return 'submitted'
  } catch (error) {
    console.error('Error submitting template version change:', error)
    return 'failed'
  }
}

export type ApprovalResult =
  | {
      ok: true
      kind: TemplateChangeKind
      newVersion: number | null
      assignments: AssignmentData[]
    }
  | { ok: false; reason: TemplateApprovalFailure }

// Approves the pending change on a template. The first selected reviewer to
// approve completes it. For a new version, the queued change is published and
// assignments are created for the new version.
export async function approveTemplateChange(
  templateId: string,
  approverId: string
): Promise<ApprovalResult> {
  const request = await prisma.templateChangeRequest.findFirst({
    where: { templateId, status: 'pending' },
    include: { reviewers: true }
  })
  if (!request) {
    const exists = await prisma.documentTemplate.findUnique({
      where: { id: templateId },
      select: { id: true }
    })
    return { ok: false, reason: exists ? 'not-pending' : 'not-found' }
  }

  if (request.requestedById === approverId) {
    return { ok: false, reason: 'self-approval' }
  }
  if (!request.reviewers.some((r) => r.reviewerId === approverId)) {
    return { ok: false, reason: 'not-reviewer' }
  }

  // Claim the request first so two reviewers approving at once can't both apply it.
  const claimed = await prisma.templateChangeRequest.updateMany({
    where: { id: request.id, status: 'pending' },
    data: { status: 'approved', decidedAt: new Date(), decidedById: approverId }
  })
  if (claimed.count === 0) return { ok: false, reason: 'not-pending' }

  const approvedAt = new Date()
  const kind = request.kind as TemplateChangeKind

  if (kind === 'create') {
    await prisma.documentTemplate.update({
      where: { id: templateId },
      data: {
        approvalStatus: 'approved',
        approvedAt,
        approvedById: approverId
      }
    })
    return { ok: true, kind, newVersion: null, assignments: [] }
  }

  const payload = request.payload as unknown as TemplateVersionChangePayload
  const published = await publishNewTemplateVersion(
    templateId,
    toVersionPublishParams(payload, request.requestedById ?? approverId)
  )
  if (!published) {
    // Release the claim so the change can be approved again.
    await prisma.templateChangeRequest.update({
      where: { id: request.id },
      data: { status: 'pending', decidedAt: null, decidedById: null }
    })
    return { ok: false, reason: 'publish-failed' }
  }

  await prisma.documentTemplate.update({
    where: { id: templateId },
    data: {
      approvalStatus: 'approved',
      approvedAt,
      approvedById: approverId
    }
  })
  const assignments = await createAssignmentsForNewVersion(
    templateId,
    published.version
  )
  return { ok: true, kind, newVersion: published.version, assignments }
}

// Emails recipients of each newly created assignment. Fire-and-forget.
export function notifyNewVersionAssignments(
  templateTitle: string,
  assignments: AssignmentData[]
): Promise<void> {
  return Promise.all(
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
        templateTitle,
        assignment.dueDate,
        process.env.BETTER_AUTH_URL ?? ''
      )
    })
  ).then(() => undefined)
}

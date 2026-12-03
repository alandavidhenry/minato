// Reviewer approval gate for tenant-library templates.

export const TEMPLATE_APPROVAL_STATUSES = [
  'pending-review',
  'approved'
] as const
export type TemplateApprovalStatus = (typeof TEMPLATE_APPROVAL_STATUSES)[number]

// 'create' = the template's first publish; 'new-version' = a later version.
export const TEMPLATE_CHANGE_KINDS = ['create', 'new-version'] as const
export type TemplateChangeKind = (typeof TEMPLATE_CHANGE_KINDS)[number]

// Payload stored on a 'new-version' change request and replayed on approval.
export interface TemplateVersionChangePayload {
  changeReason: string
  updates: Record<string, unknown>
}

export type TemplateApprovalFailure =
  | 'not-found'
  | 'not-pending'
  | 'not-reviewer'
  | 'self-approval'
  | 'publish-failed'

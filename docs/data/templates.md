# Templates: fields, versioning, review, approval

## DocumentTemplate fields

- `formSchema Json?`: array of `FormField` (`src/types/form-schema.ts`). Types: `text | textarea | number | checkbox | date | select | file | section`.
  - `select` has `options: string[]`.
  - `file` stores `{ blobPath, fileName }` once uploaded.
  - `section` is heading-only: no value, never required, excluded from `formData`.
- `questions Json?`: `{ id, question, options: string[], answer: string }[]` (comprehension questions).
- `version Int @default(1)`: incremented on each publish.
- `ownerCompanyId?`: null = tenant library (consultancy-managed). Set = that company's self-serve template (P17), visible only to that company.
- `category String @default("General")`: `'COSHH' | 'Fire Safety' | 'First Aid' | 'General' | 'Manual Handling' | 'Other' | 'PPE' | 'Risk Assessment'` (`src/types/document-template.ts`). Editable at any time, and snapshotted into history.
- `sourceType 'form' | 'upload'` (P19). For upload templates: `uploadMode 'read-only' | 'fill-and-return'`, plus `sourceDocBlobPath` (converted PDF), `sourceDocOriginalBlobPath` (retained Word original, [ADR-010](../decisions/010-retain-original-word-file.md)), `sourceDocFileName`.
- Live content changes via a plain Save. The version does not change.

## Versioning and history

- `TemplateVersionHistory` rows come in two kinds:
  - **Publish** (`savedEdit = false`): archives the superseded version, with `changeReason` set to the reason that produced that version.
  - **Plain Save** (`savedEdit = true`): archives the pre-save content at the same `version`. No reason, no re-sign, no new assignments.
- `snapshot Json`: `{ title, description, formSchema, questions, sourceType?, uploadMode?, sourceDocBlobPath?, sourceDocOriginalBlobPath?, sourceDocFileName? }`. The P19 fields are optional because older rows predate them.
- The live version's `changeReason` is on `DocumentTemplate` and is archived when the next version is published.
- Several rows can share a `version`, so the history UI compares by row `id`.
- Key functions:
  - `updateDocumentTemplate`: writes a `savedEdit` snapshot only when content changed (`hasTemplateContentChanged`, `src/lib/template-version-diff.ts`). Review-only updates write none.
  - `publishNewTemplateVersion`: requires `changeReason`. In one `$transaction`, snapshots current content, increments `version`, stores the reason and applies updates.
  - `diffTemplateSnapshots` (pure): structural diff by field or question `id`, giving added, removed, changed, unchanged.
  - `getAllDocumentTemplates` returns the tenant library only (`ownerCompanyId IS NULL`). `getDocumentTemplatesByOwnerCompany` returns one company's templates.

## Review dates (P24)

- `reviewDueAt`, `reviewPeriodMonths Int @default(12)`, `reviewOwnerId` (defaults to creator, receives reminders), `lastReviewedAt`.
- Set on create, publish, and "Reviewed — no changes". Editable via Review settings on `/admin/templates` (`PATCH /api/admin/templates/[id]`) and `/customer/admin/templates` (`PATCH /api/customer/admin/templates/[id]`, owner must be a Customer Admin of that company).
- `TemplateReview` is the audit trail for "Reviewed — no changes" (`POST /api/admin/templates/[id]/review`, or the customer-admin route). It resets the clock without bumping `version` or re-assigning.
- Reminders (`GET /api/cron/reminders`, `sendTemplateReviewReminder`): 30, 7 and 0 days, then weekly once overdue. Only the latest milestone is sent, once. Owner-less tenant templates remind every admin. Owner-less company templates remind nobody.
- The dashboard tile counts `templatesDueForReview` (overdue, or due within 30 days). This covers the tenant library only.
- The review date is printed on the signed PDF ("Document review date") and shown on the kiosk and customer views.

## Template reviewer approval (P25)

- Tenant-library templates need a reviewer's approval before they are assignable. `approvalStatus 'pending-review' | 'approved'` (default `approved`), plus `approvedAt` and `approvedById`.
- `TemplateChangeRequest`: `kind 'create' | 'new-version'`, `payload { changeReason, updates }`, `status`, requester and decision fields. One `TemplateChangeReviewer` row per selected reviewer.
- First approval wins (GitHub-style). The requester cannot approve their own change.
- Reviewers are staff admins with `canReviewTemplates`, set in Settings → Template Reviewers.
- Creating a tenant template requires `reviewerIds`. Publishing a new tenant version queues a request and returns 202. Assignment to a pending template returns 409.
- `POST /api/admin/templates/[id]/approve` publishes via `publishNewTemplateVersion`, creates the new-version assignments and sends notifications.
- `src/lib/template-approvals.ts`: `approveTemplateChange` claims the request before publishing, so two reviewers cannot both apply it. It releases the claim if publishing fails.
- Self-serve company templates are not gated.

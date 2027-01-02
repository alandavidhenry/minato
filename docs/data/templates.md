# Templates: fields, versioning, review, approval

## DocumentTemplate fields

- `formSchema Json?`: array of `FormField` (`src/types/form-schema.ts`). Types: `text | textarea | number | checkbox | date | select | file | section`.
  - `select` has `options: string[]`.
  - `file` stores `{ blobPath, fileName }` once uploaded.
  - `section` is heading-only: no value, never required, excluded from `formData`.
- `questions Json?`: `{ id, question, options: string[], answer: string }[]` (comprehension questions).
- `version Int @default(1)`: incremented on each publish.
- `ownerCompanyId?`: null = Minato library (owner-managed). Set = that company's own template or risk assessment, visible only to that company.
- `category String @default("General")`: `'COSHH' | 'Fire Safety' | 'First Aid' | 'General' | 'Manual Handling' | 'Other' | 'PPE' | 'Risk Assessment'` (`src/types/document-template.ts`). Editable at any time, and snapshotted into history.
- `sourceType 'form' | 'upload' | 'risk-assessment'` (P19; risk assessments per ADR-015). For upload templates: `uploadMode 'read-only' | 'fill-and-return'`, plus `sourceDocBlobPath` (converted PDF), `sourceDocOriginalBlobPath` (retained Word original, [ADR-010](../decisions/010-retain-original-word-file.md)), `sourceDocFileName`.
- `riskAssessment Json?`: `RiskAssessmentContent` (`src/types/risk-assessment.ts`) for `sourceType 'risk-assessment'`, null otherwise ([ADR-015](../decisions/015-risk-assessment-content-as-json.md)).
  - Header: `reference?`, `processOrActivity`, `notices[]`. On company RAs only: `location`, `reviewPeriodMonths` and, once completed, `assessment { assessedById, assessedByName, assessedAt }`.
  - `hazards[]`: `{ id, hazard, personsAtRisk, existingControls, furtherActions, initialRating?, residualRating? }`. A rating is `{ likelihood, severity }`, each 1–5.
  - `src/lib/risk-matrix.ts`: `DEFAULT_RISK_MATRIX` (5×5, bands 1–4, 5–9, 10–16, 17–25), `calculateRiskScore`, `getRiskBand`, `getRatingBand`, `isValidRiskRating`, `isRiskAssessmentContent` (shape guard) and `getCompletionIssues` (what blocks completion).
- Live template content changes via a plain Save. The version does not change. Company risk assessments follow the lifecycle below.

## Company risk assessments

- Started as a copy of an approved library RA (`companyCopyContent`, `src/lib/risk-assessment-copy.ts`: unrated, empty notes, `copiedFromId` set), as a blank draft, or by AI ([ADR-017](../decisions/017-library-matching-before-fine-tuning.md)).
- Library search: `src/lib/risk-assessment-library.ts`, PostgreSQL full-text index `DocumentTemplate_ra_search_idx`.
- AI drafting: `src/lib/risk-assessment-generation.ts`. One model drafts (`risk-assessment-draft.ts`), then a second checks (`risk-assessment-review.ts`). Ratings are always blank. Use is counted in `AiGeneration`.
  - The check adds hazards the draft missed and lists points to check. It never rewrites the draft. Both show in the editor until the RA is completed.
  - If the check fails, the draft is kept and the editor says it was not checked.
- Lifecycle (`src/lib/company-risk-assessments.ts`): `draft` → `completed` → `changed`.
  - Edits after completion go to `riskAssessmentDraft`. Workers keep signing the completed version until the changes are completed or discarded.
  - Completing needs `ra:approve` and no `getCompletionIssues` (at least one hazard, both ratings on each, company name, location, and a review period or future review date).
  - It records the assessor and date. Completing changes needs a reason, raises `version` and writes a history row.
  - Saves and completion send `updatedAt`, so nobody overwrites a colleague (409).
- Second approval (`CustomerCompany.requireSecondApproval`, off by default): a Customer Admin turns it on from the risk assessments page. It needs two people who can approve (`src/lib/second-approval.ts`).
  - "Send for approval" replaces "Complete". Anyone with `ra:edit` can send. It passes the same checks, then sets `riskAssessmentSubmission`, which locks the text.
  - A different person with `ra:approve` approves it, which completes it, or sends it back with a comment (`riskAssessmentReturn`). The sender can take it back. Approvers and the sender get emails.
  - The sender is the assessor. The approver is stored on `assessment` and prints as "Reviewed By". The review period runs from the approval.
  - Owner admins in a workspace can neither send nor approve.
  - "Reviewed, no changes" still takes one person.
- Only completed RAs can be assigned (`getAssignmentBlock`). Library RAs cannot be assigned.
- Edits use the pure helpers in `src/lib/risk-assessment-edit.ts`. A rating is saved only when both likelihood and severity are chosen.

## Versioning and history

- `TemplateVersionHistory` rows come in two kinds:
  - **Publish** (`savedEdit = false`): archives the superseded version, with `changeReason` set to the reason that produced that version.
  - **Plain Save** (`savedEdit = true`): archives the pre-save content at the same `version`. No reason, no re-sign, no new assignments.
- `snapshot Json`: `{ title, description, formSchema, questions, sourceType?, uploadMode?, sourceDocBlobPath?, sourceDocOriginalBlobPath?, sourceDocFileName?, riskAssessment? }`. The P19 fields and `riskAssessment` are optional because older rows predate them.
- The live version's `changeReason` is on `DocumentTemplate` and is archived when the next version is published.
- Several rows can share a `version`, so the history UI compares by row `id`.
- Key functions:
  - `updateDocumentTemplate`: writes a `savedEdit` snapshot only when content changed (`hasTemplateContentChanged`, `src/lib/template-version-diff.ts`). Review-only updates write none.
  - `publishNewTemplateVersion`: requires `changeReason`. In one `$transaction`, snapshots current content, increments `version`, stores the reason and applies updates.
  - `diffTemplateSnapshots` (pure): structural diff by field, question or hazard `id`, giving added, removed, changed, unchanged. RA header changes (everything but `hazards`) come back as `riskAssessmentHeader`.
  - `getAllDocumentTemplates` returns the Minato library only (`ownerCompanyId IS NULL`). `getDocumentTemplatesByOwnerCompany` returns one company's templates.

## Review dates (P24)

- `reviewDueAt`, `reviewPeriodMonths Int @default(12)`, `reviewOwnerId` (defaults to creator, receives reminders), `lastReviewedAt`.
- Set on create, publish, and "Reviewed — no changes". Editable via Review settings on `/admin/templates` (`PATCH /api/admin/templates/[id]`) and `/customer/admin/templates` (`PATCH /api/customer/admin/templates/[id]`, owner must be a Customer Admin of that company). Company RAs set their review period in the editor.
- `TemplateReview` is the audit trail for "Reviewed — no changes" (`POST /api/admin/templates/[id]/review`, or the customer route, which also takes completed RAs. It needs `ra:approve`, and admin rights for other templates). It resets the clock without bumping `version` or re-assigning.
- Reminders (`GET /api/cron/reminders`, `sendTemplateReviewReminder`): 30, 7 and 0 days, then weekly once overdue. Only the latest milestone is sent, once. Owner-less tenant templates remind every admin. Owner-less company templates remind nobody. Suspended companies are skipped.
- The dashboard tile counts `templatesDueForReview` (overdue, or due within 30 days). This covers the Minato library only.
- The review date is printed on the signed PDF ("Document review date") and shown on the kiosk and customer views.

## Template reviewer approval (P25)

- Library templates need a reviewer's approval before they are assignable. `approvalStatus 'pending-review' | 'approved'` (default `approved`), plus `approvedAt` and `approvedById`.
- `TemplateChangeRequest`: `kind 'create' | 'new-version'`, `payload { changeReason, updates }`, `status`, requester and decision fields. One `TemplateChangeReviewer` row per selected reviewer.
- First approval wins (GitHub-style). The requester cannot approve their own change.
- Reviewers are owner admins with `canReviewTemplates`, set in Settings → Template Reviewers.
- Creating a library template requires `reviewerIds`. Publishing a new library version queues a request and returns 202. Assignment to a pending template returns 409.
- `POST /api/admin/templates/[id]/approve` publishes via `publishNewTemplateVersion`, creates the new-version assignments and sends notifications.
- `src/lib/template-approvals.ts`: `approveTemplateChange` claims the request before publishing, so two reviewers cannot both apply it. It releases the claim if publishing fails.
- Company templates and risk assessments are not gated by this. Risk assessments have their own [second approval](#company-risk-assessments).

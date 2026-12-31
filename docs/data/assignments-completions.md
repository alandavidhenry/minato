# Assignments and completions

## Assignment

- Company routes assign only the company's own templates (`getAssignableTemplate`). Customer Admins may assign any of them. Others with `ra:approve` may assign its risk assessments only.
- `userId?`: set = individual assignment. Null = company-wide.
- `dueDate?`, `targetJobRoles Json?` (string array).
- `templateVersion Int @default(1)`: snapshot at creation. Partial unique indexes include it.
- `cycle Int @default(1)`: renewal cycle within a version. Part of the unique indexes (`templateId, customerCompanyId|userId, templateVersion, cycle`).
- `autoEnroll Boolean @default(false)`: company-wide only (forced false when `userId` is set).
- `recurrenceMonths Int?`: completions expire this many months after signing. Carried forward by new versions and auto-enrolment.
- `lastReminderSentAt DateTime?`: set by the reminders cron.

## Completion

- `signedById`, `signedAt`, `validUntil` (`signedAt + recurrenceMonths`, null = never expires), `signerIp` and `signerUserAgent` (captured on both the customer and kiosk routes, non-fatal if absent).
- `submittedBlobPath` / `submittedOriginalBlobPath` / `submittedFileName`: fill-and-return submissions (P19). Null for form and read-only templates.
- Only customer roles sign (`requireSigner`). Owner admins cannot, even in support.
- Risk assessments: the signer reads the RA and ticks "I have read this risk assessment" before the questions and signature. The RA is appended to the signed PDF.
- The signed PDF is immutable. Its blob path is never rewritten. It prints "Valid until" and the template review date.

## Key functions

- `getAssignmentsForUser`: filters by `targetJobRoles`, then picks highest version, highest cycle, then individual over company-wide.
- `getAssignmentStatusSummary`: completed records, outstanding users and `isOverdue`.
- `createAssignmentsForNewVersion`: replicates previous-version assignments at the new version, carrying `autoEnroll` and `recurrenceMonths` forward. Once per scope.
- `getOutstandingCompletions`: cross-company, one row per assignment with outstanding users, sorted by due date ascending.
- `getAllAssignmentsForAdmin` / `getAllCompletionsForAdmin`: unscoped lists for the admin drill-downs.
- `createCompletionRecord`: sets `validUntil` from `recurrenceMonths`.

## Auto-enrolment (P16)

- `enrollMatchingUsersForAssignment` / `enrollUserInMatchingAssignments` create an individual `Assignment` per matching user, as an audit "enrolled on [date]" record.
- Matching is stricter than view filtering: a user with no `jobRole` does not match a role-restricted `autoEnroll` assignment.
- Triggered on assignment creation, user registration, and `jobRole` changes (admin or self-service).

## Recurring sign-offs (P23, roadmap 2.1)

- A renewal is a new individual `Assignment` at `cycle + 1` with the same `templateVersion`. A completion is never re-opened.
- `renewExpiringCompletions` (`src/lib/renewals.ts`): for each completion expiring within the company's lead time (`Tenant.renewalLeadDays`, default 30), creates the cycle N+1 assignment due on the expiry date. Skipped if the user re-signed or a newer cycle or version exists. Idempotent. Announced with `sendAssignmentNotification`.
- Lapsed completions count as outstanding (`summariseUserValidity`). Status is `valid | expiring-soon | expired`, computed server-side.
- The lead time is edited on Settings → Renewals (`/api/admin/settings/renewal-lead`). Assign routes validate `recurrenceMonths` (whole number 1–120).

## Completion views

- `getCompletionGroupsByCompany` adds `expiringSoonCount` and `expiredCount`. Outstanding is counted per distinct valid user.
- `GET /api/admin/companies/[id]/completions` groups one row per template, showing only the current version. Duplicate assignments (company-wide plus auto-enrolled) are merged. `GET /api/admin/companies/[id]/completions/[templateId]` gives the merged detail.
- `extractUploadedFiles` picks `{ fieldId, fileName }` pairs from `formData` for admin download.

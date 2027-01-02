# Data layer and schema

## Stores

- **Neon PostgreSQL + Prisma**: all relational data. Schema `prisma/schema.prisma`, client generated to `src/generated/prisma/`, singleton `src/lib/prisma.ts`, driver `@prisma/adapter-pg`.
- **Azure Blob Storage**: files, in hierarchical paths. Versions by naming convention. SAS for temporary access (`src/lib/storage.ts`, `src/lib/file-system/`).
  - **Every blob path that comes from a client must pass a check in `src/lib/file-access.ts`** before it is read, written or stored.
  - File library (`/api/documents/*`, `/api/folders/*`, `/api/scan/upload`): owner admins see everything. A company's users see only `CustomerCompany.folderPath` (`src/lib/file-scope.ts`), with `files:view` to read and `files:manage` to change or share. `Completed Forms` is read-only to them.
  - Template and completion routes accept only paths that the same company or signer uploaded. Shared links last at most 90 days (`src/lib/share-expiry.ts`).
  - Only PDF and common images open in the browser. Everything else downloads (`src/lib/proxy-headers.ts`).
- **Audit log**: `ActivityLog` model in Postgres (append-only, not FK-linked to `User`), written via `src/lib/activity-logger.ts`. The legacy Azure Table `activityLogs` was copied across by `scripts/backfill-activity-logs.ts`.

## Tenancy

One `CustomerCompany` is one tenant ([ADR-016](../decisions/016-company-is-the-tenant.md)). The single `Tenant` row is Minato itself and holds platform-wide defaults.

## Models

`Tenant`, `User`, `Session`, `Account`, `Verification`, `PasswordReset`, `RateLimit`, `ActivityLog`, `CustomerCompany`, `AiGeneration`, `AiTestRun`, `DocumentTemplate`, `TemplateVersionHistory`, `TemplateReview`, `TemplateChangeRequest`, `TemplateChangeReviewer`, `Assignment`, `CompletionRecord`.

### User

- `email?` is nullable. No-email workers cannot sign in. Password hashes are on `Account`.
- `role`: `Platform Admin` (owner admin), `Customer Admin` or `Customer User`.
- `companyPermissions String[]`: what a `Customer User` may do: `ra:edit`, `ra:approve`, `completions:view`, `files:view`, `files:manage`, `users:manage`. Admins hold all of them. Who may change whom: `src/lib/company-user-rules.ts`.
- `deactivatedAt?`: set = cannot sign in, sign or be assigned documents. Signed records are kept.
- `jobRole?`: drives job-role targeting and auto-enrolment.
- `lineManagerId?`: self-reference. Routes notifications for no-email workers.
- `employeeNumber?` / `dateOfBirth?`: kiosk identity confirmation (P8). Employee number is preferred when both are set.
- `canReviewTemplates`: owner admins flagged as template reviewers (P25).
- `customerCompanyId?`: set for customer-side users. Moving someone to another company clears their access and line manager.

### Tenant

- `completionRetentionYears Int @default(5)`: see [retention](./retention-and-immutability.md).
- `reviewPeriodMonths` (default 12), `renewalLeadDays Int @default(30)` (1–180).

### CustomerCompany

- `folderPath String? @unique`: the company's blob folder, and the boundary of its files.
- `status` (`active | suspended`): a suspended company cannot sign in (`src/lib/session-guard.ts`) or use the kiosk.
- `plan` (`trial | full`): limits below. `termsAcceptedAt?` is set by self-serve sign-up.
- `requireSecondApproval Boolean @default(false)`: a second person must approve each RA. See [templates](./templates.md#company-risk-assessments).
- `reviewPeriodMonths Int?`: company override for its own templates' review period. Resolution: company override → tenant default → 12.
- `completionRetentionYears Int?` is planned, not built. See [retention](./retention-and-immutability.md).

### AiGeneration

One use of AI by a company (`src/lib/ai-usage.ts`): `kind` (`ra-draft | questions`), `status` (`pending | succeeded | failed`), model, token counts, `request`, `result`, `sourceIds` and `templateId`. For drafts, the model and tokens are the drafter's, and `result.review` holds the check with its own. Failed uses do not count. Deleted with the company.

Monthly AI limits and library copies (`src/lib/entitlements.ts`). An owner admin sets the plan.

| Plan  | AI drafts | Question suggestions | Library copies |
| ----- | --------- | -------------------- | -------------- |
| trial | 5         | 20                   | 10             |
| full  | 50        | 200                  | unlimited      |

### AiTestRun

A run saved on the owner AI test page (`src/lib/ai-test-runs.ts`): the brief, both models, the result, and the costs and model details as they were when saved. Minato's own, not tied to a company. Owner admins delete them by hand.

### RateLimit

Counts requests to public endpoints that send email (`src/lib/rate-limit.ts`). Keys are hashed. The daily cron deletes expired rows.

### Nullable JSON

Prisma nullable JSON fields use `Prisma.NullableJsonNullValueInput` / `Prisma.InputJsonValue`. The helper `toJsonValue` in `src/lib/prisma-json.ts` maps `undefined`/`null`/value to the right write shape. Used by `assignments.ts` and `document-templates.ts`.

## Shared pure helpers (client-safe, no Prisma import)

- `src/lib/data-retention.ts`: `isWithinRetentionPeriod`, `getRetentionEndDate`.
- `src/lib/review-dates.ts`: `computeReviewDueAt`, `getReviewStatus` (`ok | due-soon | overdue`), `isReviewReminderDay` (30, 7, 0 days), `isValidReviewPeriod` (1–120).
- `src/lib/completion-validity.ts`: `computeValidUntil` (month-end clamping), `getValidityStatus` (`valid | expiring-soon | expired`), `DEFAULT_RENEWAL_LEAD_DAYS = 30`, `isValidRecurrenceMonths` (1–120).
- `src/lib/form-schema-utils.ts`: `isFieldVisible`, shared by client rendering and server validation.
- `src/lib/form-validation.ts`: `getMissingRequiredFields`, `getVisibleFormData`.
- `src/lib/signature.ts`: `isValidSignatureDataUrl`.

For template and assignment fields, see [templates](./templates.md) and [assignments and completions](./assignments-completions.md).

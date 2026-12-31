# Data layer and schema

## Stores

- **Neon PostgreSQL + Prisma**: all relational data. Schema `prisma/schema.prisma`, client generated to `src/generated/prisma/`, singleton `src/lib/prisma.ts`, driver `@prisma/adapter-pg`.
- **Azure Blob Storage**: files, in hierarchical paths. Versions by naming convention. SAS for temporary access (`src/lib/storage.ts`, `src/lib/file-system/`).
  - **Every blob path that comes from a client must pass a check in `src/lib/file-access.ts`** before it is read, written or stored. The file library (`/api/documents/*`, `/api/folders/*`, `/api/scan/upload`) is staff-only. Template and completion routes accept only paths that the same company or signer uploaded. Shared links last at most 90 days (`src/lib/share-expiry.ts`).
- **Audit log**: `ActivityLog` model in Postgres (append-only, not FK-linked to `User`), written via `src/lib/activity-logger.ts`. The legacy Azure Table `activityLogs` was copied across by `scripts/backfill-activity-logs.ts`.

## Models

`Tenant`, `User`, `PasswordReset`, `CustomerCompany`, `DocumentTemplate`, `TemplateVersionHistory`, `TemplateReview`, `TemplateChangeRequest`, `TemplateChangeReviewer`, `Assignment`, `CompletionRecord`.

### User

- `email?` and `passwordHash?` are nullable. No-email workers cannot log in.
- `jobRole?`: drives job-role targeting and auto-enrolment.
- `lineManagerId?`: self-reference. Routes notifications for no-email workers.
- `employeeNumber?` / `dateOfBirth?`: kiosk identity confirmation (P8). Employee number is preferred when both are set.
- `canReviewTemplates`: staff admins flagged as template reviewers (P25).
- `customerCompanyId?`: set for customer-side users.

### Tenant

- `completionRetentionYears Int @default(5)`: see [retention](./retention-and-immutability.md).
- `reviewPeriodMonths` (default 12), `renewalLeadDays Int @default(30)` (1–180).

### CustomerCompany

- `reviewPeriodMonths Int?`: company override for its own templates' review period. Resolution: company override → tenant default → 12.
- `completionRetentionYears Int?` is planned, not built. See [retention](./retention-and-immutability.md).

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

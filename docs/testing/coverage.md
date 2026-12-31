# Test coverage by area

Add a line here when adding tests for a new area. Keep entries to one line each.

## Unit (`src/lib/`)

Full coverage of `src/lib/` and `src/lib/file-system/`. Pure helpers are tested directly. Prisma-backed functions are tested against mocks.

| Area                            | Key files                                                                                                                                                                                                                                                               |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Templates and versions          | `document-templates`, `template-version-history`, `template-version-diff`                                                                                                                                                                                               |
| Template approvals (P25)        | `template-approvals`                                                                                                                                                                                                                                                    |
| Assignments and enrolment       | `assignments`: auto-enrolment role matching, dedup, recurrence carry-forward                                                                                                                                                                                            |
| Completions                     | `completion-records`: `validUntil`, validity summaries, group counts, signer capture                                                                                                                                                                                    |
| Renewals (P23)                  | `renewals`: window, cycle+1, recipient routing, skips, idempotency                                                                                                                                                                                                      |
| Validity and review dates       | `completion-validity`, `review-dates`, `template-reviews`                                                                                                                                                                                                               |
| Reminders                       | `reminders`                                                                                                                                                                                                                                                             |
| Outstanding and dashboard       | `outstanding-completions`, `dashboard` (week and month windows), compliance KPIs                                                                                                                                                                                        |
| Forms                           | `form-validation`, `form-schema-utils`, `starter-templates`                                                                                                                                                                                                             |
| Documents and AI                | `document-conversion`, `document-upload`, `document-text-extraction`, `comprehension-question-source`, `comprehension-question-generation` (mocked Gotenberg and Foundry)                                                                                               |
| Risk assessments                | `risk-matrix`, `risk-assessment-view`, `risk-assessment-edit`, `risk-assessment-copy`, `risk-assessment-draft`, `risk-assessment-library`, `risk-assessment-load`, `company-risk-assessments`, `risk-rating-pick`, `risk-assessment-import/*` (parser, sanitiser, plan) |
| Tenancy, access and permissions | `access`, `company-permissions`, `company-user-rules`, `company-template-access`, `customer-companies`, `company-folder`, `file-access`, `file-scope`, `session-guard`                                                                                                  |
| Sign-up, plans and limits       | `sign-up`, `entitlements`, `ai-usage`, `rate-limit`                                                                                                                                                                                                                     |
| PDF and signature               | `completion-pdf` (renders every field type, signature, "Valid until"), `risk-assessment-pdf`, `signature`                                                                                                                                                               |
| Retention and users             | `data-retention`, `user-database` (password verify, tenant resolution, lead-time and retention getters)                                                                                                                                                                 |
| Storage                         | `storage` (`uploadBlob`, `downloadBlob`)                                                                                                                                                                                                                                |
| Callback paths                  | `callback-path` (safe post-sign-in redirects)                                                                                                                                                                                                                           |

## Integration (`src/app/api/__tests__/`)

Route handlers, mocked libs. Each covers auth, role gates, 404 and 400 validation, and 500 paths.

| Area                            | Routes                                                                                                                                                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Health                          | `health` (liveness, no dependency calls); `health/deep` (DB and Blob)                                                                                                                                                        |
| Admin users                     | list (with company name), CRUD, `jobRole`/`lineManagerId`/`employeeNumber`/`dateOfBirth` PATCH, password reset                                                                                                               |
| Admin companies and assignments | company-wide and individual create, due dates, job roles, notifications, line-manager routing, `recurrenceMonths`, `autoEnroll`; owner workspace (`admin-workspace`)                                                         |
| Admin completions               | list, company grouping (current version, merged duplicates), template detail, download, file download, delete guard (403 within retention)                                                                                   |
| Templates                       | create (reviewer requirement), publish-version (400 without reason; 202 pending review), approve, version history, document Preview, review, generate-questions                                                              |
| Customer                        | assignments (job-role filter, complete with validation, password re-entry, IP and UA capture, submission for fill-and-return), documents, completions                                                                        |
| Customer Admin                  | completions (company scope), status (cross-company 404), PDF download, self-serve templates and assignments, review-period settings, users                                                                                   |
| Company permissions and files   | `customer-permissions` (who may call each customer route, by permission), `company-files` (folder boundary, share links need `files:manage`)                                                                                 |
| Risk assessments                | Customer Admin list, create, edit, save, complete, discard, library copy, AI draft and PDF routes (`customer-admin-risk-assessment*`, `customer-admin-ra-draft`); signing with a risk assessment (`signing-risk-assessment`) |
| Route guards                    | `route-guards`: every route calls a guard, so a new route without one fails the suite                                                                                                                                        |
| Sign-up                         | `signup`: flow and same reply for known and unknown addresses                                                                                                                                                                |
| Kiosk                           | `GET /api/signoff/[companyId]`, `POST` sign-off (identity check, case-insensitive employee number, comprehension check, file fields)                                                                                         |
| Upload and fill-and-return      | upload-document (size, type, conversion), `upload-submission`, `upload-file`, `document` SAS routes                                                                                                                          |
| Dashboard and reports           | `dashboard/stats`, `dashboard/completions`, `dashboard/compliance-kpis`, `completions/outstanding`, `completions/history`, `admin/assignments`                                                                               |
| Activity logs                   | list, role access, userId and companyId filters, date range, limit                                                                                                                                                           |
| Settings                        | data-retention, renewal-lead, review-period, template-reviewers                                                                                                                                                              |
| Cron                            | reminders: auth, sends, renewals, template reviews, `lastReminderSentAt`, 500 paths                                                                                                                                          |

## Component and PDF

- `completion-pdf.tsx` and `risk-assessment-pdf.tsx` render PDFs in unit tests.
- Component tests cover the risk-assessment editor, view, AI draft form and notice, the sign-up form and the customer user-access UI.
- Add an entry here when a new component area gets tests.

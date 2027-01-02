# App structure

## `src/app`

| Path                 | Purpose                                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin/`             | Owner admin portal: users, companies, templates, assignments, activity, completions, settings                                                            |
| `customer/`          | Company pages. `documents/` and `completions/` are the person's own. `files/` is the company folder. `admin/` is company management, shown by permission |
| `documents/`         | Owner admin file library                                                                                                                                 |
| `signoff/`           | Public kiosk pages, no auth. Worker list, then sign-off with identity check                                                                              |
| `scan/`              | Document scanning. Built but unlinked from navigation                                                                                                    |
| `shared/`            | Public shared document views                                                                                                                             |
| `s/`                 | Short-URL redirects                                                                                                                                      |
| `auth/`              | Sign-in, sign-up, error, forgot and reset password                                                                                                       |
| `terms/`, `privacy/` | Public legal pages. The terms are a draft                                                                                                                |
| `api/`               | Route handlers: `admin/*`, `customer/*`, `documents/*`, `folders/*`, `signoff/*`, `signup`, `cron/*`, `health/*`, `auth/*`                               |

Company pages under `customer/admin/`:

| Page               | Needs                                                    |
| ------------------ | -------------------------------------------------------- |
| `risk-assessments` | `ra:edit` (`ra:approve` to complete, approve and assign) |
| `completions`      | `completions:view`                                       |
| `templates`        | Customer Admin                                           |
| `users`            | `users:manage`                                           |

`customer/files` needs `files:view`. Its `Completed Forms` folder is read-only.

Route notes:

- Upload routes: `admin/templates/upload-document` and `customer/admin/templates/upload-document` (P19) convert and retain Word/PDF. `customer/assignments/[id]/upload-file` and `signoff/.../upload-file` handle `file` form fields.
- Source doc view: `customer/assignments/[id]/document` (SAS URL), and `admin/templates/[id]/document` for the admin Preview tab.
- Fill-and-return: `customer/assignments/[id]/upload-submission` (P19 Phase 5).
- Drill-downs: `admin/assignments` (all assignments) and `admin/completions/history` (all completions, filtered client-side by date).
- AI questions: `admin/templates/[id]/generate-questions` and the customer-admin equivalents for templates and risk assessments. POST only. Nothing is written until the admin saves in the edit dialog.
- Every non-public API route starts with a guard from `src/lib/access.ts`: `requireOwner`, `requireCompany` or `requireSigner` (file routes use `requireFileScope`). The company id comes from the session, never the request. `route-guards.test.ts` fails if a route has no guard.
- Risk assessments: `customer/admin/risk-assessments` lists the company's own and the library. `new` drafts with AI. `[id]` is the editor and read view. APIs under `/api/customer/admin/risk-assessments`: list, copy or blank (`POST`), `library`, `draft` (AI), and per id save (`PUT`), delete, `complete`, `submit`, `approve`, `send-back`, `discard`, `pdf`, `generate-questions`. `/api/customer/admin/settings/second-approval` holds the company switch.
- AI test: `admin/ai-test` lets owner admins pick the drafting and checking models, run both on a brief and compare costs. A run can be saved (`AiTestRun`, `/api/admin/ai-test/runs`) with its inputs, result, costs and model details, reloaded into the form, or compared side by side with another. No allowance is used. Model prices and scores are typed into `src/lib/ai-models.ts`.
- Users: `/api/customer/admin/users` adds people. A person with an email gets a 7-day invitation. Without one they sign on the kiosk and need a line manager.
- Support: "Open workspace" on a company page (`/api/admin/workspace`) sets an 8-hour cookie. The `customer/admin` pages then work for that company, with a banner. It is logged.
- Kiosk: `GET /api/signoff/[companyId]` lists workers with `verificationType` (`employeeNumber` | `dateOfBirth` | null). `POST /api/signoff/[companyId]/[assignmentId]/complete` needs a matching `verificationValue` when set (case-insensitive for employee number).

## `src/components`

- `admin/`: dialogs for create, edit, publish-version, version history and diff. `create-template-dialog` and `edit-template-dialog` take `apiBasePath` (default `/api/admin/templates`) so the customer portal reuses them. Both offer form vs upload mode.
- `admin/form-builder/`: field palette (click or drag to add), sortable field cards (`@dnd-kit`), starter-template picker.
- `customer/`: company components, e.g. `assign-company-template-dialog` and `user-form-dialog`.
- `risk-assessment/`: the read view, the company editor (ratings on the 5×5 matrix), library search and preview, AI draft form and completion dialog.
- `support-banner.tsx`: shown while an owner admin has a company open.
- `providers/`: RBAC, auth, theme, breadcrumb.
- `ui/`: Radix-based primitives (Textarea, Separator, Skeleton, Command, DataTable).
- `form-field-renderer.tsx`: shared field renderer for customer, kiosk and admin preview.
- `signature-pad.tsx`: canvas signature (`react-signature-canvas`), resizes via ResizeObserver, emits a trimmed PNG data URL.

## `src/lib`

- `file-system/`: file and folder operation abstractions.
- `pdf/`: `completion-pdf.tsx` (`@react-pdf/renderer`, embeds the signature and "Valid until" / review date).
- `access.ts`, `company-user-rules.ts`, `company-users.ts`: tenant boundary and company user management.
- `file-access.ts`, `file-scope.ts`: who may use which file.
- `company-risk-assessments.ts`, `second-approval.ts`, `risk-assessment-*.ts`: RA lifecycle, approval, library search, AI drafting and checking.
- `entitlements.ts`, `ai-usage.ts`, `rate-limit.ts`, `sign-up.ts`: plans, AI allowance, public request limits, sign-up.
- `signature.ts`: validates a PNG data URL and its size.
- `document-text-extraction.ts`: PDF text via `pdfjs-dist` legacy build. Capped at 20 pages / 15,000 characters.
- `ai-client.ts`: the one entry point for AI. Uses `ai-ollama.ts` when `OLLAMA_MODEL` is set (local development), otherwise `ai-foundry.ts`, which passes Claude deployments to `ai-claude.ts`.
- `comprehension-question-source.ts` and `comprehension-question-generation.ts`: AI question generation. Output is validated against the same rules as the client.

## Other conventions

- Path alias `@/*` → `src/*`.
- `next.config.mjs` sets `output: 'standalone'` for Docker.
- All activity is logged to the `ActivityLog` table in Postgres via `src/lib/activity-logger.ts`.
- Storage: Blob Storage for files (SAS for temporary access, `src/lib/storage.ts`). No Table Storage in use.

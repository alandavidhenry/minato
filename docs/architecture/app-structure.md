# App structure

## `src/app`

| Path         | Purpose                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin/`     | Consultancy admin dashboard: users, companies, templates, assignments, activity, completions, settings                                      |
| `customer/`  | Client-company pages: documents and assignments. `customer/admin/` = Customer Admin only (team completions, self-serve templates, settings) |
| `documents/` | Consultancy staff file browser                                                                                                              |
| `signoff/`   | Public kiosk pages, no auth. Worker list, then sign-off with identity check                                                                 |
| `scan/`      | Document scanning. Built but unlinked from navigation                                                                                       |
| `shared/`    | Public shared document views                                                                                                                |
| `s/`         | Short-URL redirects                                                                                                                         |
| `auth/`      | Sign-in, error, forgot and reset password                                                                                                   |
| `api/`       | Route handlers: `admin/*`, `customer/*`, `customer/admin/*`, `signoff/*`, `cron/*`, `health/*`, `auth/*`                                    |

Route notes:

- Upload routes: `admin/templates/upload-document` and `customer/admin/templates/upload-document` (P19) convert and retain Word/PDF. `customer/assignments/[id]/upload-file` and `signoff/.../upload-file` handle `file` form fields.
- Source doc view: `customer/assignments/[id]/document` (SAS URL), and `admin/templates/[id]/document` for the admin Preview tab.
- Fill-and-return: `customer/assignments/[id]/upload-submission` (P19 Phase 5).
- Drill-downs: `admin/assignments` (all assignments) and `admin/completions/history` (all completions, filtered client-side by date).
- AI questions: `admin/templates/[id]/generate-questions` and the customer-admin equivalent. POST only. Nothing is written until the admin saves in the edit dialog.
- Risk assessments (plan 1.5): `customer/admin/risk-assessments` lists the library and the company's copies. `[id]` is the editor. `GET`/`POST /api/customer/admin/risk-assessments` lists them and makes a copy from an approved library RA. The `PATCH` on `customer/admin/templates/[id]` validates `riskAssessment` content.
- Kiosk: `GET /api/signoff/[companyId]` lists workers with `verificationType` (`employeeNumber` | `dateOfBirth` | null). `POST /api/signoff/[companyId]/[assignmentId]/complete` needs a matching `verificationValue` when set (case-insensitive for employee number).

## `src/components`

- `admin/`: dialogs for create, edit, publish-version, version history and diff. `create-template-dialog` and `edit-template-dialog` take `apiBasePath` (default `/api/admin/templates`) so the customer portal reuses them. Both offer form vs upload mode.
- `admin/form-builder/`: field palette (click or drag to add), sortable field cards (`@dnd-kit`), starter-template picker.
- `customer/`: Customer Admin self-serve components, e.g. `assign-company-template-dialog`.
- `risk-assessment/`: the read view, and `risk-assessment-editor` (the company editor, with ratings on the 5×5 matrix).
- `providers/`: RBAC, auth, theme, breadcrumb.
- `ui/`: Radix-based primitives (Textarea, Separator, Skeleton, Command, DataTable).
- `form-field-renderer.tsx`: shared field renderer for customer, kiosk and admin preview.
- `signature-pad.tsx`: canvas signature (`react-signature-canvas`), resizes via ResizeObserver, emits a trimmed PNG data URL.

## `src/lib`

- `file-system/`: file and folder operation abstractions.
- `pdf/`: `completion-pdf.tsx` (`@react-pdf/renderer`, embeds the signature and "Valid until" / review date).
- `signature.ts`: validates a PNG data URL and its size.
- `document-text-extraction.ts`: PDF text via `pdfjs-dist` legacy build. Capped at 20 pages / 15,000 characters.
- `comprehension-question-source.ts` and `comprehension-question-generation.ts`: AI question generation via Azure AI Foundry. Output is validated against the same rules as the client.

## Other conventions

- Path alias `@/*` → `src/*`.
- `next.config.mjs` sets `output: 'standalone'` for Docker.
- All activity is logged to the `ActivityLog` table in Postgres via `src/lib/activity-logger.ts`.
- Storage: Blob Storage for files (SAS for temporary access, `src/lib/storage.ts`). No Table Storage in use.

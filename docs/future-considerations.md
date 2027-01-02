# Future considerations

Open work only: deferred items, known gaps and things to revisit. Built features are not listed here. The code, tests and git history hold them.

Product plan: [roadmap](./roadmap/core-gaps.md). Past decisions: [ADRs](./decisions/README.md). Full index: [docs/index.md](./index.md).

## Deferred from built work

**P8: kiosk sign-off**

- One-time PIN to the line manager before kiosk sign-off. Not built. Revisit if a customer asks.

**P19: upload documents**

- Structured extraction from filled-in documents into a searchable store. Document Intelligence is provisioned (`infrastructure/modules/document_intelligence/`) but unused in app code. See [ADR-006](./decisions/006-document-intelligence-deferred.md).

**P23: recurring sign-offs**

- Recurrence can only be set at assignment creation, not edited afterwards.
- Lead time is per tenant, not per assignment.
- Outstanding page and dashboard KPIs count per assignment. A lapsed completion with no renewal yet (cron missed) shows there only after the cron creates the next cycle.
- Kiosk shows renewals like any assignment, with no expiry wording. No "Expiring soon" filter or KPI.

**P24: template review dates**

- Changing a default review period does not re-date existing templates.
- Dashboard tile counts tenant-library templates only.

**P25: reviewer approval**

- Plain Save on an approved tenant template changes live content without review. Only publishing is gated.
- Reviewer sees a version bump, not a diff of the pending content.
- Requester is not excluded from the reviewer dropdown. They just cannot approve.
- Self-serve company templates are not gated.
- Assign dialog still lists pending templates. The server returns 409.
- Approval checks the request's reviewer list, not the current flag. Un-ticking someone does not withdraw an existing request.

## Risk assessments

- **Library import (plan 1.2):** the dry run and the local loader (`scripts/load-risk-assessments.ts`) exist. The real import waits for the sanitisation report to be approved (D11). Until then, only the local database holds the imported library.
  - Bracketed codes, postcodes, phone numbers, emails and company names are removed automatically (D16, D6). Unbracketed client names, such as "Cumbria Granite & Marble - Overall Assessment", are only flagged when they match a header client, site or location value. They need a `clientTerms` entry or a `titles` override from the reviewer.
  - Cross-reference links between templates (D19, proposed). Text such as "See also RA035 Pressure Washing" is kept as written, not linked.
  - Notices that sat between hazard rows lose their position. Notice and section headings mid-table are flagged for review.
- **Read view (plan 1.3):** shown in the admin template preview, the library preview and the worker sign-off pages. Printing from the browser is not yet checked. The template POST routes still pass `sourceType` through unchecked; validate it there.
- **Editing and completion (plan 1.5):**
  - The "Library updated" diff for company copies is not built. Copies link to their library RA (`copiedFromId`) but do not record the library version, so the diff has nothing to compare yet.
  - Drafts save on a button, not autosave.
  - No delete button for risk assessments in the UI. The DELETE API exists.
- **Control bank (plan 1.2 and 1.6):** the `ControlSuggestion` table is not built. Control suggestions while typing, and the 14 controls from archived RAs, wait for it.
- **AI drafting:** works locally with Ollama (`qwen2.5:7b`), which is for development only. A second model checks each draft. With the local model it catches some gaps and misses others, and many of its points are minor. One suggested question had a doubtful answer.
  - No Foundry model has been called yet. The code for them, Claude included, is tested against mocks only. First check that each accepts JSON mode and `max_completion_tokens`.
  - Next: apply the Terraform for Development, then have Simon review about 10 drafts from the AI test page and choose `draft_model` and `review_model`.
  - Terraform has the models but has not been applied. GLM still needs a subscription sign-up, and applying fails without it. See [Foundry models](./infrastructure/provisioning.md#foundry-models).
  - Both DeepSeek models are at the subscription's quota of 20,000 tokens a minute, which may be too low for one draft.
  - Model prices, scores and retirement dates in `src/lib/ai-models.ts` are typed in by hand. Muse Ember's price is from third parties.
- **Second approval:** "Reviewed, no changes" still takes one person. The notification bell does not show assessments waiting for approval. The Playwright suite does not cover it.

## Sign-up, plans and billing

- **Stripe billing:** not built. An owner admin sets each company's plan by hand on the company page. Limits are in `src/lib/entitlements.ts`.
- **Self-serve sign-up:** off unless `SIGNUP_ENABLED` is `true`. `/terms` is a draft with `[to be added]` gaps. `/privacy` is updated. Both need review by someone qualified before sign-up is turned on. See [operations](./infrastructure/operations.md#turning-on-sign-up).
- **Onboarding wizard and seeded starter library** for new companies: not built.
- **Terraform:** `ai_foundry.models` and `signup_enabled` are in code. Terraform has not been applied for them.
- **Reminders and sign-up clean-up:** the schedule in `.github/workflows/reminders.yml` is commented out, so neither runs until it is enabled. See [deployment](./infrastructure/deployment.md#reminders-workflow).

## Users and access

- **Kiosk:** anyone with the company link and a worker's id can read the documents assigned to them, RAs included. This is the same trust model as the kiosk worker list.
- **/admin pages** are guarded in the browser only. Their APIs are guarded on the server.
- **Changing your own email** on `/profile` is not verified.
- **Moving someone to another company** clears their access and line manager, but leaves their individual assignments with the old company. Check `updateUser` in `src/lib/user-database.ts`.
- **Deactivated people** are still copied into individual assignments when a new template version is published.
- **Bulk import** of users (plan 2.5) is not built. Deactivation is built, but there is no separate "left" status.

## Small known gaps

- Customer Admin completions view may show duplicate template rows (P2).
- `/customer/admin/templates` lacks category grouping and search (P20).
- Reminder schedule is hard-coded (-3, -1, 0, then weekly). Should be tenant-configurable.
- Settings → Security on `/admin/settings` saves nothing.
- The user manual can be downloaded by owner admins only. A copy for customers would leave out its Minato team section.
- The unsaved-changes warning does not cover the browser Back button.
- Local dev: short links to non-PDF files are refused, because Azurite links are not https. Production is unaffected.
- Upload and fill-and-return flows have no E2E coverage. Needs Gotenberg in the E2E environment.
- Coverage target: >90% on `src/lib/`, plus critical API routes and key E2E journeys. Don't chase 100% at the cost of test quality.

## Compliance and data protection

- **GDPR right to erasure:** not built. The conflict with retention is in [erasure and open decisions](./data/erasure-and-open-decisions.md). P22 only stops premature deletion of signed records.
- **Retention:** Azure immutability, per-company retention and container isolation are designed but not built. See [retention and immutability](./data/retention-and-immutability.md).
- **Privacy policy** (`src/app/privacy/page.tsx`): keep in sync with new personal data or sub-processors. Have it reviewed by someone qualified before external customers.
- **Terms** (`src/app/terms/page.tsx`): a draft. Fill the gaps and have it reviewed before sign-up opens.
- **Certified e-signatures:** confirm with Simon whether any H&S standard needs them, versus the audit trail. See [ADR-004](./decisions/004-electronic-signing-audit-trail.md).

## Role model

- Three roles: `Platform Admin` (Owner admin), `Customer Admin` and `Customer User`. Customer Users get company permissions as tick boxes, set by a Customer Admin. See [ADR-016](./decisions/016-company-is-the-tenant.md).
- `Read-only`/`Auditor` role: deferred until a concrete use case.

## Multi-tenancy

Each `CustomerCompany` is the tenant. Company routes take the company id from the session through `requireCompany()`, and `route-guards.test.ts` fails if a route has no guard. See [ADR-016](./decisions/016-company-is-the-tenant.md).

- Postgres row-level security is not used. Enforcement is in application code and tests.

## Deployment

- No staging environment. Consider a `staging` branch between `dev` and `main` if release risk justifies it.
- Terraform has not been applied for the AI model capacity and sign-up settings. See [provisioning](./infrastructure/provisioning.md#ai-and-sign-up-settings).

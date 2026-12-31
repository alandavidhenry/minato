# Future considerations

Open work only: deferred items, known gaps and things to revisit. Built features are not listed here. The code, tests and git history hold them. Last built: **P25**.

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

## Small known gaps

- RA import (plan 1.2): dry run only, so nothing is written to the database yet.
  - Bracketed codes, postcodes, phone numbers, emails and company names are removed automatically (D16, D6). Unbracketed client names, such as "Cumbria Granite & Marble - Overall Assessment", are only flagged when they match a header client, site or location value. They need a `clientTerms` entry or a `titles` override from the reviewer.
  - Cross-reference links between templates (D19, proposed). Text such as "See also RA035 Pressure Washing" is kept as written, not linked.
  - Signature blocks (D20): the import keeps one or two blocks with their roles. How they are signed, and whether name and role are filled in automatically, is not yet decided.
  - Notices that sat between hazard rows lose their position. Notice and section headings mid-table are flagged for review.
- Risk assessments (plan 1.3): the read view is in the admin template preview only. Not yet in the library browser, customer documents, kiosk or sign-off, and not yet checked in a browser (phone layout and print). The template POST routes still pass `sourceType` through unchecked; validate it there.
- Risk assessments (plan 1.5): not yet built: the `canEditRiskAssessments` manager flag (only Customer Admins can edit), "Complete RA" (rating and location checks, assessor and dates), the "Library updated" diff for copies, and `derivedFromTemplateId`/`derivedFromVersion` on copies. The editor saves on a button, not autosave, and library search is still to come (1.6).

- Customer Admin completions view may show duplicate template rows (P2).
- `/customer/admin/templates` lacks category grouping and search (P20).
- Reminder schedule is hard-coded (-3, -1, 0, then weekly). Should be tenant-configurable.
- Local dev: short links to non-PDF files are refused, because Azurite links are not https. Production is unaffected.
- Upload and fill-and-return flows have no E2E coverage. Needs Gotenberg in the E2E environment.
- Coverage target: >90% on `src/lib/`, plus critical API routes and key E2E journeys. Don't chase 100% at the cost of test quality.

## Compliance and data protection

- **GDPR right to erasure:** not built. The conflict with retention is in [erasure and open decisions](./data/erasure-and-open-decisions.md). P22 only stops premature deletion of signed records.
- **Retention:** Azure immutability, per-company retention and container isolation are designed but not built. See [retention and immutability](./data/retention-and-immutability.md).
- **Privacy policy** (`src/app/privacy/page.tsx`): keep in sync with new personal data or sub-processors. Have it reviewed by someone qualified before external customers.
- **Certified e-signatures:** confirm with Simon whether any H&S standard needs them, versus the audit trail. See [ADR-004](./decisions/004-electronic-signing-audit-trail.md).

## Role model

- Role assignments must be tenant-scoped once multi-tenancy is built ([ADR-003](./decisions/003-five-fixed-roles.md), [ADR-007](./decisions/007-multi-tenancy-shared-database.md)).
- `Read-only`/`Auditor` role: deferred until a concrete use case.

## Multi-tenancy

Not built. **Do not build ahead of need.** See [ADR-007](./decisions/007-multi-tenancy-shared-database.md).

## Deployment

- No staging environment. Consider a `staging` branch between `dev` and `main` if release risk justifies it.

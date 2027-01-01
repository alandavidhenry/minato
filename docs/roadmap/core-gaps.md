# Roadmap: core-loop gaps

**Scope guardrail:** _"get the right H&S documents to the right people, prove they read and understood them, and keep that proof."_ Score every item against it. Items that only loosely fit are **Adjacent**, and are built only when a customer asks, since that is where H&S suites become unfocused and expensive.

Built items are not listed here. Open known gaps are in [future considerations](../future-considerations.md).

## Current state

| Capability                                                                    | State                             |
| ----------------------------------------------------------------------------- | --------------------------------- |
| Template library (form builder, Word/PDF upload, categories, versions, diffs) | ✅                                |
| Comprehension questions (manual and AI-generated)                             | ✅                                |
| Assignment (company-wide, individual, job role, auto-enrol)                   | ✅                                |
| Distribution (email, line-manager routing, kiosk)                             | ✅                                |
| Sign-off (declaration, drawn signature, immutable PDF)                        | ✅                                |
| Tracking (dashboards, overdue, KPIs, CSV/XLSX; reminder schedule off)         | ✅                                |
| Client self-serve (Customer Admin, company permissions)                       | ✅                                |
| Risk assessments (library, company copies, completion, PDF, AI drafts)        | ✅ (AI quality untested)          |
| Each company is a tenant, with plan limits                                    | ✅                                |
| Self-serve sign-up                                                            | Built, off until `SIGNUP_ENABLED` |
| Retention guard                                                               | ✅ app-level only                 |

Not yet sellable as SaaS: Stripe billing, white-labelling and the legal review of `/terms`. See [SaaS and pricing](./saas-and-pricing.md).

## Gaps, ranked by likelihood in the first month

### 2.3 Training / sign-off matrix

People down the side, documents across the top, each cell coloured by status (signed, due, overdue, expired, not required). Every auditor asks for this.
**Proposal:** `/admin/companies/[id]/matrix` and `/customer/admin/matrix`, filter by job role, export XLSX and PDF. Read-model only.

### 2.4 Audit / compliance pack

Getting evidence for an HSE visit or insurer means downloading PDFs one by one.
**Proposal:** one-click per-company pack: cover summary (rates, overdue list, matrix), current document per assignment, signed PDFs for a date range. ZIP or merged PDF. Background job with an emailed link. Strong upsell.

### 2.5 Worker lifecycle

- No bulk user import. Onboarding 60 people means 60 manual creates.
- Deactivation is built (`deactivatedAt`): a deactivated person cannot sign in or be assigned documents, and signed records stay. There is no separate "left" status.

**Proposal:** CSV/XLSX import with a preview (name, email, job role, line manager). A `left` status with `leftAt`, so leavers drop out of outstanding counts and kiosk lists while signed records stay. Also the base for GDPR anonymisation. Transfers between companies need a hook like the job-role one.

### 2.6 Onboarding packs

Auto-enrolment works one template at a time, but a starter needs a set (policy, fire, first aid, DSE, role-specific).
**Proposal:** `TemplateBundle` assigned as a unit to new users. Due dates relative to start ("within 5 working days").

### 2.7 Group sign-off (toolbox talks)

The Toolbox Talk template stores attendees as free text, so there is no individual signature.
**Proposal:** a supervisor opens a briefing session on one device. Each attendee picks their name and signs in turn. One session record with N individual completions, optionally a group photo. Reuses the kiosk and signature components.

### 2.8 Tamper-evidence

IP and user-agent are captured (P8), but the PDF cannot be independently verified.
**Proposal:** store a SHA-256 of each signed PDF. Print a verification QR linking to a public `/verify/[id]` page. Later, Azure immutability ([retention](../data/retention-and-immutability.md)). Cheap, and a good marketing line.

### 2.9 Accessibility for real workforces

Many target sectors have workers with English as a second language or low literacy.
**Proposal (AI-assisted, human-approved):**

- Translated versions of templates. The admin approves each translation. The signed PDF records the language read.
- Read-aloud on kiosk and web pages (browser TTS or Azure Speech).
- Plain-English key-point summary above long documents.

This supports "reasonable steps to ensure understanding", which is the point of comprehension questions.

### 2.10 Smaller known gaps

- Customer Admin completions view may show duplicate template rows (P2 note).
- `/customer/admin/templates` lacks category grouping and search (P20 note).
- No GDPR erasure or anonymisation flow (see [erasure](../data/erasure-and-open-decisions.md)).
- Reminder schedule is hard-coded (-3, -1, 0, then weekly). Should be tenant-configurable.
- Upload and fill-and-return flows have no E2E coverage.

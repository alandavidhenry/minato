# Plan: Minato for small companies and the consultancies that serve them

Drafted on 2026-12-07. Evidence: [competitor review](./competitor-review.md). This is a proposal until it is agreed with Simon. Once agreed, it replaces [phases](./phases.md).

## Positioning

Evotix and EcoOnline are broad EHS suites. They sell to mid-market and enterprise buyers, on 36-month contracts, with £4k–£8k onboarding fees and implementations measured in weeks or months. Minato does not try to match their breadth. It wins on four things:

1. **A ready-made library.** Simon's 859 risk assessments are available on day one. EcoOnline excludes "creation of industry-specific content (e.g., specialised risk templates)" from its implementation, and Evotix sells form changes as a service.
2. **Speed.** Every page and action should feel instant. Setting up a client should take minutes, not weeks.
3. **Proof of understanding.** Read, answer comprehension questions, sign, and get an immutable signed PDF. Neither competitor states this full loop.
4. **Built for consultancies.** One consultancy runs many client companies, and each client has its own self-serve admin.

Target price: £25–99/month for a direct small business, or £149–249/month plus £5–10 per extra client for a consultancy. No setup fee and no minimum term.

## Workstream 1: Risk assessments as native web documents

This covers options A and B and the AI follow-up.

### 1.1 Data model (effort S–M)

- Add `sourceType: 'risk-assessment'` to `DocumentTemplate`, with a new `riskAssessment Json?` column. Use `toJsonValue` from `src/lib/prisma-json.ts`.
- New types in `src/types/risk-assessment.ts`:
  - **Header:** `reference`, `location`, `processOrActivity`, `assessedBy`, `assessmentDate`, `reviewPeriodMonths`.
  - **Notices:** a list of banner notices (the orange full-width rows).
  - **Hazards:** a list of `{ id, hazard, personsAtRisk, initialRating, existingControls, furtherActions, residualRating }`.
  - **Rating:** `'L' | 'M' | 'H'`, held behind a `RatingScheme` type so a 5×5 matrix can be added later without migrating data.
- Versioning, diffs, review dates and approval reuse the existing template machinery:
  - Extend the snapshot type in `TemplateVersionHistory` with `riskAssessment?`.
  - Extend `diffTemplateSnapshots` to diff hazard rows by `id`.
- Hazard search needs a derived index: a `tsvector` column, or a `RiskHazardIndex` table rebuilt when a template is published. It is used by the library search and the control suggestions (1.6).
- **ADR needed:** store RA content as JSON on the template, versus normalised hazard tables. JSON is recommended. Versioning comes for free because snapshots already work this way, and the derived index covers search.

### 1.2 Import the 859 Word risk assessments (effort M)

- A one-off script, `scripts/import-risk-assessments.ts`. It reads `.docx` files from a folder outside the repo, so no client material is committed.
- **Dry run first.** Write a JSON preview and a report: parsed, failed, rating values normalised, and duplicate references.
- **Parsing.** The parser targets the standard single-table layout, which covers 843 of the 859 files (98%).
- **Skip:** Word lock files (`~$…`).
- **Separate handling:**
  - The 10 COSHH hazard-category assessments (RA200–209) get a second parser, or are imported as their own structure.
  - About 6 one-offs are converted by hand, or later by AI (1.7).
- **Idempotent.** The template key is the reference (`RA066`), and the revision (`.02`) becomes the `version`. Re-running the import updates templates rather than duplicating them.
- **Archive versions:** either import them as version history or skip them (decision D7).
- **Client-specific RAs** (for example RA225 Mocketts Farm Cottages, RA485 Ruddick Landscape Services and RA771 The Ferry House) are imported as company-owned templates, or excluded (decision D6).
- **Imported templates:**
  - Approved directly, with an `imported` activity-log entry, so 859 reviewer approvals are not queued.
  - Category `Risk Assessment`.
  - `reviewDueAt` set from the assessment date plus the review period.
- **Reminder gotcha:** most files are dated around 2021 with a 2-year review period, so hundreds will import as overdue. Review reminder emails must be suppressed, or batched into a single digest, before the first cron run after import (decision D5).

### 1.3 Read view in HTML: option A (effort S–M)

- A shared `RiskAssessmentView` component renders the header block, notices and hazard table, with colour-coded rating cells built from semantic tokens (no palette classes) and a rating-matrix legend.
- Used in the admin preview, customer documents, the kiosk and assignment sign-off. Workers read the RA, answer comprehension questions and sign. This is the existing core loop.
- Responsive: on a phone each hazard becomes a stacked card, with no sideways scrolling.
- A print stylesheet makes browser printing work without the PDF.

### 1.4 Formatted PDF export (effort M)

- `src/lib/pdf/risk-assessment-pdf.tsx`, using React-PDF ([ADR-005](../decisions/005-pdf-react-pdf.md)). Landscape A4.
- Each page repeats the header block and the table column headings, so long tables split cleanly across pages.
- Footer: reference, version, review date and "Page X of Y". A consultancy logo goes in the header (later per tenant, under white-labelling).
- A "Download PDF" button on every RA view. The PDF is generated on demand and cached in blob storage per template version.
- The signed completion PDF embeds the exact RA content that was signed, so the record stands alone.

### 1.5 Editing: option B (effort M–L)

**Who can edit.** Only privileged users, enforced in API routes as well as the UI.

| Who                                                                                 | Can edit                                                                            |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Platform Admin, Tenant Admin                                                        | Library RAs, through the existing publish, version and approval flow.               |
| Customer Admin                                                                      | Their own company's RAs.                                                            |
| Customer User with a new `canEditRiskAssessments` flag (for example a site manager) | Their own company's RAs. The flag is granted by a Customer Admin or a Tenant Admin. |
| Everyone else                                                                       | Read-only.                                                                          |

**How a client edits.**

- **"Use for my company"** on a library RA makes a company-owned copy, with `derivedFromTemplateId` and `derivedFromVersion` recorded. The copy is then edited freely.
- When the library version moves on, the company copy shows "Library updated: review changes", with a diff. The client's edits are never overwritten.
- **"New blank RA"** starts with the header pre-filled from the company and one empty hazard row.

**The editor.**

- Table editing: add, delete, duplicate and drag to reorder rows.
- Rating dropdowns that show the colour.
- Keyboard flow: Tab moves to the next cell, and Enter adds a row.
- Drafts autosave, and "Publish" uses the existing change-reason flow.

**Review gate (decision D3).** Do client-edited RAs need consultant review before they can be assigned? The recommendation is no by default, with a tenant setting to switch it on.

### 1.6 Library scale and speed (effort M)

- 859 more templates break a list that loads everything at once. Add server-side search over title, reference and hazard text, plus category and sub-group filters and pagination. Fix the existing gap where `/customer/admin/templates` has no search.
- **Control suggestions without AI.** While someone types a hazard, suggest existing controls from the 8,100 imported hazard rows. This is quick, free, and speeds up both blank and edited RAs.

### 1.7 Future: AI drafts a new RA when the library has none (effort M–L)

1. A search finds no match, and the user sees "Draft with AI".
2. The user enters a short task description: activity, site and equipment.
3. The model drafts the RA from the most similar library RAs (retrieved through the 1.1 index), so the draft matches Simon's house style and wording.
4. The output is structured JSON validated against the RA type. It is saved as a draft and never auto-published. This is the same human-review rule as for AI questions ([ADR-011](../decisions/011-cheap-llm-question-generation.md)).
5. Usage is metered per tenant, and quota'd by plan.

The same pipeline later turns any uploaded Word or PDF document into a structured form. This is gap 1 in the competitor review, and it answers Simon's "auto-generated templates" need for documents beyond RAs.

## Workstream 2: Speed and simplicity (alongside workstream 1)

1. **Performance baseline.** Measure the key flows (template list, open an RA, assign, sign) and set a budget of under 1 second per interaction. Add a CI check later. (S–M)
2. **Reviewer approval (P25) becomes opt-in per tenant.** A solo consultant currently cannot approve their own change. (S)
3. **Single "Publish update" button.** Hide the Plain Save vs Publish distinction, and show diffs on demand. (S)
4. **Builder ergonomics for non-RA forms.** Paste a list to create fields, duplicate a field, and copy a template to many clients in one step. (M)

## Workstream 3: Close the core gaps small clients need

In order, from the competitor review §4:

1. Training / sign-off matrix with XLSX and PDF export (S–M).
2. Bulk user import and leavers (S–M).
3. Certificate records with expiry (M).
4. Expand the existing hard-coded starter templates (`src/lib/starter-templates.ts`) into a sector starter library (S).

Later, and only on demand:

- Lightweight inspections, then corrective actions, then an incident form with a RIDDOR flag.
- An offline PWA.

## Workstream 4: SaaS foundations (before charging anyone except Simon)

As in [SaaS and pricing](./saas-and-pricing.md):

- Multi-tenancy enforcement
- Entitlements
- Stripe billing
- Self-serve signup with a seeded starter library
- Legal pages and a DPA
- Moving off the free infrastructure tiers, with a cost-per-tenant estimate

This must be in place before the RA library is offered to other tenants.

## Sequence

| Step | Delivers                                                                                                          | Workstreams        |
| ---- | ----------------------------------------------------------------------------------------------------------------- | ------------------ |
| 1    | RA model, import dry run, read view, PDF export. Simon can use his library in Minato.                             | 1.1–1.4, 2.1       |
| 2    | RA editing with permissions, fork-from-library, library search and control suggestions. P25 approval made opt-in. | 1.5, 1.6, 2.2, 2.3 |
| 3    | Training matrix, bulk users and leavers, certificates.                                                            | 3                  |
| 4    | SaaS foundations, then the first external customers.                                                              | 4                  |
| 5    | AI-drafted RAs, then AI document-to-form.                                                                         | 1.7                |

Each item goes through the `/feature` loop: types, tests, implementation, `npm run checks`, then docs.

## Decisions needed from you and Simon

- **D1. Rating scheme.** Keep H/M/L, or move to a numeric 5×5 matrix? The documents say "Use matrix", but the matrix itself isn't in them. Please send Simon's matrix.
- **D2. Variant ratings.** What do "HH", "HHH", "M/H" and the blank ratings mean? Should they map to H, M or something else? (About 1% of rows.)
- **D3. Client edits.** Are client-edited RAs used without consultant review? (Recommended: yes, with an optional review setting.)
- **D4. Who is privileged on the client side.** Customer Admin plus flagged managers, as proposed?
- **D5. Imported review dates.** Hundreds will be overdue on import. Should they keep their real dates with a single digest email, or be reset to the import date?
- **D6. Client-specific RAs.** Attach each to its company, or leave them out?
- **D7. Archive versions.** Import them as version history, or skip them?
- **D8. "Assessed By".** It currently says AW Safety Management. When a client edits an RA, does it become the client's name, both names, or the editor's name?
- **D9. Ownership and licensing.** Who owns the RA library? Can it be offered to other tenants, and on what terms (included, a paid pack, or a revenue share)? This blocks external sale of the library, not Simon's own use.

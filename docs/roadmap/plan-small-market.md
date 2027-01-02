# Plan: Minato for small companies and the consultancies that serve them

Drafted on 2026-12-07. Updated on 2026-12-17 with decisions D1–D12 (see the end). Evidence: [competitor review](./competitor-review.md). This is a proposal until it is agreed with Simon. Once agreed, it replaces [phases](./phases.md).

**Status (2026-12-31):** each section below says what is built. Most of Workstream 1 is built, and so is Workstream 4 apart from billing. Open gaps are in [future considerations](../future-considerations.md). Each company is a tenant ([ADR-016](../decisions/016-company-is-the-tenant.md)).

## Positioning

Evotix and EcoOnline are broad EHS suites. They sell to mid-market and enterprise buyers, on 36-month contracts, with £4k–£8k onboarding fees and implementations measured in weeks or months. Minato does not try to match their breadth. It wins on four things:

1. **A ready-made library.** The 859-RA library is available on day one, and we own it (D9). EcoOnline excludes "creation of industry-specific content (e.g., specialised risk templates)" from its implementation, and Evotix sells form changes as a service.
2. **Speed.** Every page and action should feel instant. Setting up a client should take minutes, not weeks.
3. **Proof of understanding.** Read, answer comprehension questions, sign, and get an immutable signed PDF. Neither competitor states this full loop.
4. **Built for consultancies.** One consultancy runs many client companies, and each client has its own self-serve admin.

Target price: £25–99/month for a direct small business, or £149–249/month plus £5–10 per extra client for a consultancy. No setup fee and no minimum term.

## Workstream 1: Risk assessments as native web documents

This covers options A and B and the AI follow-up.

### How a risk assessment moves through Minato

Decisions D5 and D8 mean a library RA is a generic starting point, not a finished assessment. It becomes a real assessment only when someone at a company completes it.

| Stage                    | What it is                                                                                                                                                                     | Dates and assessor                                                                                                                                               | Who can see or use it                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Library RA**           | Generic hazards and controls. No client, site, date, assessor or rating.                                                                                                       | No assessment date or assessor. An annual library review date for the consultancy only (D12), never copied to company RAs.                                       | Everyone can view it and download a PDF. It cannot be assigned to workers.                                                                                       |
| **Company draft**        | Created by "Use for my company" or "New blank RA".                                                                                                                             | Not set yet.                                                                                                                                                     | Privileged users of that company (D4).                                                                                                                           |
| **Completed company RA** | The draft after rating every hazard on the 5×5 matrix (D1), adding the location, and setting a review period. The person who completes it becomes the assessor and owner (D8). | The assessment date is the completion date. The review date is the completion date plus the review period the user chose (D5). Review reminders go to the owner. | It can be assigned to workers, who read it, answer questions and sign. It goes live with no consultant review by default; a tenant setting can require one (D3). |
| **Revised company RA**   | A new version after editing or reviewing.                                                                                                                                      | The dates reset on publish, through the existing versioning and review machinery.                                                                                | As above.                                                                                                                                                        |

A consultant can complete an RA on a client's behalf, in which case the consultant is recorded as the assessor.

### 1.1 Data model (effort M)

- Add `sourceType: 'risk-assessment'` to `DocumentTemplate`, with a new `riskAssessment Json?` column. Use `toJsonValue` from `src/lib/prisma-json.ts`.
- New types in `src/types/risk-assessment.ts`:
  - **Library content:**
    - `processOrActivity`
    - `notices`, a list of banner notices
    - `notes`, optional text shown below the header fields (D17)
    - `signatureBlocks`, one or two, each with a role (D20)
    - `hazards`, a list of `{ id, hazard, personsAtRisk, existingControls, furtherActions }`
  - **Completion fields, company RAs only:**
    - `location` and `assessedById`, the owner (D8)
    - `assessmentDate` and `reviewPeriodMonths`, entered manually (D5)
    - each hazard's `initialRating` and `residualRating`
- **5×5 matrix (D1).** A rating is `{ likelihood: 1–5, severity: 1–5 }`. The score is likelihood × severity (1–25), and it maps to a band.
  - The default descriptors and bands follow the Mitti 5×5 matrix (D10), as in the table below. They are tenant settings that each tenant can adjust.
  - The rating is held behind a `RatingScheme` type, so the matrix can change later without migrating data.
  - Band colours come from new semantic tokens in `globals.css` (`--risk-acceptable`, `--risk-adequate`, `--risk-tolerable`, `--risk-unacceptable`), never palette classes.
  - The old H/M/L ratings and the "HH", "HHH" and "M/H" variants are dropped (D2).
    **Default 5×5 matrix (D10).** Source: [Mitti, "5x5 risk matrix"](https://mitti.com/topics/risk-assessment/5x5-risk-matrix), accessed 2026-12-17. The descriptions below are in our own words.

| Score | Likelihood                                               | Severity                                                    |
| ----- | -------------------------------------------------------- | ----------------------------------------------------------- |
| 1     | Rare: only in unusual circumstances                      | Insignificant: no serious injury or illness                 |
| 2     | Unlikely: could happen, but not expected                 | Minor: mild injury or illness                               |
| 3     | Possible: might happen at some point                     | Significant: needs medical attention, limited treatment     |
| 4     | Likely: will probably happen                             | Major: irreversible injury or illness, ongoing medical care |
| 5     | Almost certain: expected, possibly more than once a year | Severe: fatality                                            |

| Score (likelihood × severity) | Band         | Colour | Action                                  |
| ----------------------------- | ------------ | ------ | --------------------------------------- |
| 1–4                           | Acceptable   | Green  | Keep current controls.                  |
| 5–9                           | Adequate     | Yellow | Monitor, and consider further analysis. |
| 10–16                         | Tolerable    | Orange | Review soon and add improvements.       |
| 17–25                         | Unacceptable | Red    | Stop the activity and act immediately.  |

- **Reuse the existing template machinery:**
  - Extend the snapshot type in `TemplateVersionHistory` with `riskAssessment?`.
  - Extend `diffTemplateSnapshots` to diff hazard rows by `id`.
  - Library RAs get no assessor. They carry a 12-month library review date, so the consultancy reviews its own content once a year (D12). Company RAs use the review period the user enters (D5).
- **Company copies** link to their library RA with `copiedFromId` (see 1.5).
- **Control bank.** A `ControlSuggestion` table stores hazard text, control text and the source reference, and is searchable with a `tsvector` column. It is seeded from current and archived RAs (1.2) and powers the suggestions in 1.6.
- **Decided:** RA content is JSON on the template ([ADR-015](../decisions/015-risk-assessment-content-as-json.md)).
- **Built (2026-12-17):** the `riskAssessment` column and migration, types, `src/lib/risk-matrix.ts` (default matrix, scoring, banding, shape guard, completion checks) and hazard diffs.
  - The assessor and date are one `assessment` block (`assessedById`, `assessedByName`, `assessedAt`), set on completion.
  - The `--risk-*` colour tokens are in `globals.css`. Copies link to their library RA with `copiedFromId`, but the library version is not stored.
  - Still to do: the control bank (1.2 and 1.6), and per-tenant matrix settings.

### 1.2 Import the 859 Word risk assessments (effort M)

**The script.**

- A one-off script, `scripts/import-risk-assessments.ts`. It reads `.docx` files from a folder outside the repo.
- Dry run first: write a JSON preview and a report covering parsed files, failures and every sanitisation change.

**Scope.**

- The parser targets the standard single-table layout, which covers 843 of the 859 files (98%).
- Word lock files (`~$…`) are skipped.
- The 10 COSHH hazard-category assessments (RA200–209) get a second parser.
- About 6 one-offs are converted by hand, or later by AI (1.7).

**Idempotent.** Reference numbers are not unique: 859 files share 784 references, because of sector and client variants such as `RA045` (GEN), (AG) and (IRTR). So the key is the reference plus a short hash of the original title (`RA045-3f9a1c2e`). It is stable across runs and carries no client names. A re-run updates templates rather than duplicating them. Every imported RA starts as version 1 in Minato.

**Superseded revisions.** 14 current files are older revisions of another current file (`RA073.05` and `.06`). Only the highest revision is imported. The older ones are treated like the archive: controls only.

**What is dropped from every file:**

- Issue and review dates (D5). The maximum review period is kept (D14).
- "Assessed By": AW Safety Management or any named person (D8).
- The location field, which is filled in when a company completes the RA.
- All H/M/L ratings (D1, D2).

**Removing client and address references (D6).**

- A detection pass flags every title, notice and table cell that contains:
  - a company or site name
  - an address or postcode
  - a non-generic location value
  - a parenthetical client code such as "(FH)", "(CP)" or "(Bimson)"
- Flagged text is replaced with generic wording, or removed. Titles are made generic, for example "RA225.03 - Mocketts Farm Cottages" becomes "Holiday Cottages – General".
- Everything the script changed is listed in the report for Alan or Simon to approve before the real import (D11). An RA that makes no sense once the client is removed is excluded.

**Archive (D7).**

- The 71 archived versions are not imported as templates.
- Their control measures are extracted, sanitised the same way, and deduplicated against current controls, using normalised text and then a near-duplicate check.
- Only new controls go into the control bank (`ControlSuggestion`), attributed to their reference.

**Imported library RAs:**

- Approved directly, with an `imported` activity-log entry, so 859 reviewer approvals are not queued.
- Category `Risk Assessment`.
- A library review date 12 months after import (D12). The source documents' old dates are not used, so nothing imports as overdue.
- **Gotcha:** 859 templates all due on the same day would send 859 sets of reminder emails to every admin. So the import staggers the due dates across the 12 months (about 72 a month, in reference order), and library reminders go out as one weekly digest rather than one email per template.

**Built: dry run (2026-12-19).**

- Run it with `npx tsx scripts/import-risk-assessments.ts --source "<RA folder>" --out "<folder outside the repo>" [--config <config.json>]`.
  - It writes `preview.json`, `report.md` and `config-starter.json`, and nothing to the database.
  - It refuses an output folder inside the repo, because the report quotes client names. Keep the config outside the repo for the same reason.
- The code is in `src/lib/risk-assessment-import/`:
  - `docx-document.ts` reads Word XML.
  - `parse-risk-assessment.ts` parses the standard layout, mapping columns by header label and grid position.
  - `parse-hazard-category.ts` parses the COSHH files RA200–209. Each exposure route becomes a hazard, plus one hazard for use, handling and storage. First aid becomes notices. These files are always flagged for review.
  - `sanitise.ts` handles D6.
  - `plan-import.ts` covers revisions, keys, review flags and archive controls.
- **First run, with no config.** All 859 current files parse, including the 7 that use "AREA WITH KNOWN HAZARDS" headers.
  - 845 RAs and 8,266 hazards would be imported.
  - 16,330 H/M/L ratings and 34 signature rows are dropped.
  - Archive and superseded files add 14 new controls.
  - Bracketed codes and company names are removed automatically (D16), so they no longer need classifying.
- **Next.** Alan checks the Notes fields and the numbered titles by hand (D21). Then re-run until the report is approved (D11).
- **Loaded 2026-12-24 (local database only).** `scripts/load-risk-assessments.ts` writes the 845 RAs from a dry-run `preview.json` as approved library templates under one tenant. Each is keyed by its import key, so re-running skips those already loaded. Review dates fall 12 to 23 months out, spread across the year in reference order. Each load is logged as an `import`. `--remove` takes the imported RAs out of the tenant. The 14 archive controls are not loaded: the control bank (1.6) does not exist yet.
- **After approval:** the real import, which approves the RAs directly, staggers their review dates and sends a weekly digest; and the `ControlSuggestion` table (1.6).

### 1.3 Read view in HTML: option A (effort S–M)

- A shared `RiskAssessmentView` component renders the header, notices and hazard table. A completed RA also shows its 5×5 scores as coloured band cells built from semantic tokens (no palette classes), with a matrix legend.
- Library RAs show hazards and controls with an "Unrated – complete for your company to rate" state.
- **Built 2026-12-24:** `RiskAssessmentView` (`src/components/risk-assessment/`), with its helpers in `src/lib/risk-assessment-view.ts`. It now shows in the admin template preview, the library preview and the worker sign-off pages. Still to do: a browser check of the phone and print layouts.
- Responsive: on a phone each hazard becomes a stacked card, with no sideways scrolling. A print stylesheet makes browser printing work.

### 1.4 Formatted PDF export (effort M)

- `src/lib/pdf/risk-assessment-pdf.tsx`, using React-PDF ([ADR-005](../decisions/005-pdf-react-pdf.md)). Landscape A4.
- Each page repeats the header block and table headings. A completed RA's PDF adds a 5×5 matrix key.
- Footer: reference, version, review date (company RAs only) and "Page X of Y". The tenant logo goes in the header. The 2026-12-27 refinement removed the footer (see the end).
- **Built 2026-12-27:** `generateRiskAssessmentPDF` in `src/lib/pdf/risk-assessment-pdf.tsx` on the new layout (D23 and the 2026-12-27 refinement). Header block and table headings repeat. Only Total risk is coloured, using hex values of the `--risk-*` tokens, since React-PDF cannot read oklch. The matrix key is added when any hazard is rated. The route is `/api/customer/admin/risk-assessments/[id]/pdf`. Still to do: per-version caching, the tenant logo, and a visual check of the layout.
- Library RA PDFs are clearly marked as generic templates, not completed assessments.
- PDFs are generated on demand and cached per template version. The signed completion PDF embeds the exact RA content that was signed.

### 1.5 Editing and completion: option B (effort M–L)

**Who can edit** (D4). Enforced in API routes as well as the UI.

| Who                                                     | Can edit                                                                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Platform Admin                                          | Library RAs, through the existing publish and version flow. Any company RA, on the company's behalf. |
| Customer Admin                                          | Their own company's RAs.                                                                             |
| Customer User with the `ra:edit` permission (a manager) | Their own company's RAs. Customer Admins tick it in the company permissions.                         |
| Everyone else                                           | Read-only.                                                                                           |

**How a company uses an RA.**

- **"Use for my company"** on a library RA makes a company draft. A user can also start a **"New blank RA"**.
- **"Complete RA"** checks that every hazard has initial and residual 5×5 ratings, that the location is filled, and that a review period is set. It then publishes the RA with today's assessment date and the current user as assessor and owner.
- When the library version moves on, completed copies show "Library updated: review changes", with a diff. The company's edits are never overwritten.

**The editor.**

- Table editing: add, delete, duplicate and drag to reorder rows.
- Each rating uses a likelihood picker and a severity picker that show the score and band colour live.
- Keyboard flow: Tab moves to the next cell, and Enter adds a row.
- Drafts autosave, and changes after completion use the existing change-reason flow.
- **Built:** Customer Admins, and users with `ra:edit`, pick a library RA on `/customer/admin/risk-assessments` and choose "Use for my company", which makes an unrated copy (`companyCopyContent`). A blank RA can also be started. The editor at `/customer/admin/risk-assessments/[id]` rates each hazard (initial and residual) and edits all text, with a Save button. "Complete RA" checks the ratings, location and review period, and needs `ra:approve`. Completed RAs can be assigned. Workers read the RA and tick "I have read" before the questions and signature.
- **Not yet:** autosave (the editor saves on a button), and the "Library updated" diff (see future considerations).

### 1.6 Library scale and speed (effort M)

- **Built:** server-side search for the RA library, over title, reference and hazard text, with pages (Postgres full-text index `DocumentTemplate_ra_search_idx`).
- **Still to do:** category and sub-group filters, and the gap where `/customer/admin/templates` has no search.
- **Control suggestions without AI.** While someone types a hazard, suggest controls from the control bank, which holds about 8,100 current hazard rows plus the new controls from the archive. This is quick and free. **Not built:** the control bank.

### 1.7 AI drafts a new RA when the library has none (effort M–L)

**Built, partly.** `src/lib/risk-assessment-draft.ts` drafts from a brief, with about five similar library RAs as examples (found by full-text search), plus the company's own completed RAs. A second model then checks the draft, adds missed hazards and lists points to check. Ratings are left blank, and a person rates and completes the draft. Usage is counted per company per month against the plan (`src/lib/entitlements.ts`). It runs on a local Ollama model in development and on Foundry when deployed. Not yet: quality checked on the Foundry model (see future considerations). Owner admins compare models on `/admin/ai-test`.

The steps below are the design.

1. A search finds no match, and the user sees "Draft with AI".
2. The user enters a short task description.
3. The model drafts hazards and controls from the most similar library RAs and the control bank, so the draft matches the library's style.
4. The output is structured JSON validated against the RA type. It becomes a company draft, which still has to be rated and completed by a person (1.5), so nothing is auto-published ([ADR-011](../decisions/011-cheap-llm-question-generation.md)).
5. Usage is metered per tenant, and quota'd by plan.

The same pipeline later turns any uploaded Word or PDF document into a structured form. This is gap 1 in the competitor review.

## Workstream 2: Speed and simplicity (alongside workstream 1)

1. **Performance baseline.** Measure the key flows and set a budget of under 1 second per interaction. (S–M)
2. **Reviewer approval (P25) becomes opt-in per tenant.** (S)
3. **Single "Publish update" button.** Hide the Plain Save vs Publish distinction, and show diffs on demand. (S)
4. **Builder ergonomics for non-RA forms.** Paste a list to create fields, duplicate a field, and copy a template to many clients in one step. (M)

## Workstream 3: Close the core gaps small clients need

1. Training / sign-off matrix with XLSX and PDF export (S–M).
2. Bulk user import and leavers (S–M). Deactivation is built; bulk import and a leavers status are not.
3. Certificate records with expiry (M).
4. A sector starter library (S).

Later, and only on demand: lightweight inspections, then corrective actions, then an incident form with a RIDDOR flag, then an offline PWA.

## Workstream 4: SaaS foundations (before charging anyone except Simon)

As in [SaaS and pricing](./saas-and-pricing.md). Built: multi-tenancy, entitlements (trial and full plans), self-serve sign-up (off until `SIGNUP_ENABLED`) and draft legal pages. Not built: Stripe billing, the seeded starter library for new companies, a DPA, and moving off the free infrastructure tiers. The library can be offered to every tenant (D9), so billing and the legal review are the blockers to selling it.

## Sequence

| Step | Delivers                                                                                                                   | Workstreams        |
| ---- | -------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 1    | RA model with the 5×5 matrix, sanitised import dry run, archive control extraction, read view, PDF export.                 | 1.1–1.4, 2.1       |
| 2    | Company drafts, completion and editing with permissions, library search and control suggestions. P25 approval made opt-in. | 1.5, 1.6, 2.2, 2.3 |
| 3    | Training matrix, bulk users and leavers, certificates.                                                                     | 3                  |
| 4    | SaaS foundations, then the first external customers.                                                                       | 4                  |
| 5    | AI-drafted RAs, then AI document-to-form.                                                                                  | 1.7                |

Each item goes through the `/feature` loop: types, tests, implementation, `npm run checks`, then docs.

**Status at 2026-12-31:** step 1 is mostly built (the read view needs a browser check). Step 2 is mostly built: the control bank and the library diff are not, and P25 approval is not yet opt-in. Step 3 is not started. Step 4 is partly built: sign-up and plans are built, Stripe is not. Step 5 is partly built: AI drafts are built, but their quality is not yet tested with a real model.

## Decisions (agreed 2026-12-17)

| #   | Decision                                                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Use a 5×5 likelihood × severity matrix.                                                                                                                                                                                                                                                                                    |
| D2  | Drop the HH, HHH and M/H variants. They were severity variations, which the 5×5 severity scale replaces.                                                                                                                                                                                                                   |
| D3  | Company RAs need no consultant review by default. A tenant setting can require one.                                                                                                                                                                                                                                        |
| D4  | Customer Admins and flagged managers can edit their company's RAs.                                                                                                                                                                                                                                                         |
| D5  | Remove the original issue and review dates. The dates are set when a company completes an RA, using a review period the user enters manually.                                                                                                                                                                              |
| D6  | Remove all client and address references from imported RAs.                                                                                                                                                                                                                                                                |
| D7  | Skip archived versions, but extract any control measures not already in the library into the control bank.                                                                                                                                                                                                                 |
| D8  | Remove AW Safety Management and every other "Assessed By" name. The user who completes the RA is the assessor and owner.                                                                                                                                                                                                   |
| D9  | We own the intellectual property in the library, so it can be offered to all tenants.                                                                                                                                                                                                                                      |
| D10 | The default 5×5 descriptors and bands follow the Mitti 5×5 matrix (see 1.1). Each tenant can adjust them.                                                                                                                                                                                                                  |
| D11 | Either Alan or Simon can approve the import sanitisation report.                                                                                                                                                                                                                                                           |
| D12 | Library RAs are reviewed by the consultancy about once a year, using a 12-month library review date.                                                                                                                                                                                                                       |
| D13 | Every RA uses one header layout, in this order: Location, Assessment of Process / Risk, Reference Number, Date of Assessment / Last Review, Maximum Review Period, Assessed By, then an optional Notes field. Remove any other header field (for example Client, Site or Relevant Department). Agreed by Alan, 2026-12-24. |
| D14 | On import, keep data only in: Assessment of Process / Risk, Reference Number, Maximum Review Period, Notes, and the hazard table (minus personal data). Location, Date of Assessment / Last Review and Assessed By keep their labels but no data. Agreed by Alan, 2026-12-24.                                              |
| D15 | The footer Print Name, Signed and Date fields (every signature block) are always blank in the library. A company's completed RA fills them. Agreed by Alan, 2026-12-24.                                                                                                                                                    |
| D16 | Remove company names, client names, site addresses and bracketed codes (for example "(GEN)", "(Bimson)") from titles, header and table text. Agreed by Alan, 2026-12-24.                                                                                                                                                   |
| D17 | Notices that apply to the whole RA move from the hazard table into Notes. Example: "Young Persons / Work Experience to be appointed a Mentor…" in RA762.01. Agreed by Alan, 2026-12-24.                                                                                                                                    |

| D18 | The template reference is the reference in the file name (RA769.01 gives RA769). A different Reference Number in the header is replaced, and the change is shown in the report. Agreed by Alan, 2026-12-24. |
| D19 | Proposed, not decided: link one RA to another (for example "See also RA035 Pressure Washing"). Until then, cross-reference text stays as written. Logged in [future considerations](../future-considerations.md). |
| D20 | A template has one or two signature blocks, and at least one. Print name, signature and date are always blank on the template. Each block keeps its role from the source (for example "Mentor / Manager"). Agreed by Alan, 2026-12-24. Open: how the blocks are signed, and whether name and role are filled in automatically. |
| D21 | Titles that are the same after removing names and codes are numbered, for example "Lone Working 1" and "Lone Working 2", so they can be merged later. Agreed by Alan, 2026-12-24. |
| D22 | Left off the library for now: the sign-off line "This Risk Assessment is to be signed…" and the declaration beside the signature blocks ("By signing above…"). Either can be added to the template later if required. Agreed by Alan, 2026-12-24. |
| D23 | Imports leave the Notes field empty. Notes are for the customer's own use. Single lines above the first hazard and text after a review period move to the notices, not to Notes. Agreed by Alan, 2026-12-27. |

**Amendment to D5 (2026-12-24).** The maximum review period is now kept on import (D14), so it is no longer removed. The original issue and review dates are still removed.

**Amendment to D13 (2026-12-24).** Every template has a Notes field, even when it is empty, so notes can be checked by hand later.

**Implemented 2026-12-24.** The parser and sanitiser apply D13–D18, and the dry run was re-run. Client, company and site values from the header are removed from the text, with and without their legal suffix (D16). Titles that match after this are numbered (D21). Sign-off text is left off (D22). The `notes` and `signatureBlocks` fields are optional on `RiskAssessmentContent`, and the matrix validator does not yet check them.

One item is open: how signature blocks are signed (D20).

**Template refinement (2026-12-27, Alan).** The template layout changed. Amendments:

- **Header, in order:** Company name, Division (optional), Location, Activity / task, Reference Number, Next review date, Maximum Review Period, Assessed By, Reviewed By (optional). Company name, Division and Reviewed By are new fields. Company name is required to complete an RA.
- **Next review date.** Blank until the RA is approved. On approval it shows the approval date plus the review period, or the custom date picked, as dd/mm/yyyy. Example: approved 27/12/2026 with a 1-year period shows 27/12/2027.
- **Maximum Review Period:** 1 year, 2 years, or a custom date (`customReviewDate`, YYYY-MM-DD).
- **Notes:** the field is for the customer's own notes. Imports leave it empty (D23, amends D14 and D17).
- **Table columns, in order:** Hazard and how harm can occur, Those at risk, Initial rating (Likelihood, Severity, Total risk), Risk control measures, Residual rating (Likelihood, Severity, Total risk), Further actions to control (optional). Only Total risk is coloured by band, using the existing four band colours.
- **Footer removed.** The signature blocks and print date are not shown, and the importer no longer records signature roles (amends D15 and D20). Assessed By and Reviewed By are print-name fields in the header, and electronic signing comes later.
- **Dates:** four-digit years throughout.
- **Imports:** new imports use this layout. The 845 RAs already loaded locally were written under the old one and must be reloaded.
- **Not done:** the PDF export (1.4) still uses the old layout.

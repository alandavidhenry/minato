# Competitor review: Evotix and EcoOnline

Researched on 2026-12-07.

- **Sources.** Every competitor claim cites a source `[S#]`. The sources are listed at the end, and all were accessed on 2026-12-07.
- **Unverified.** Anything not found on a public page is marked **Unverified**.
- **Review sites.** G2 and Capterra blocked automated access. Their pages were read from copies the user saved on the same date. EHS Reviews [S37] was seen only through a search summary.
- **Review quality.** Most reviews were invited by the vendor and many were rewarded with gift cards. Treat them as indicative, not representative. See §7.

## 1. Minato baseline

- **Templates:** form builder (text, textarea, number, checkbox, date, select, file, section). Word/PDF upload, read-only or fill-and-return. Eight H&S categories. Versioning with change reasons and diffs. Review dates with reminders. Reviewer approval before a template can be assigned.
- **Comprehension questions:** written manually or suggested by AI.
- **Assignments:** to a company, an individual or job roles. Auto-enrolment of matching users. Due dates. Recurring re-sign-off with renewal cycles.
- **Distribution:** email notifications, line-manager routing, reminder cron, and a shared-device kiosk with an identity check for workers without email.
- **Completions:** declaration and drawn signature. Immutable signed PDF with IP and user agent recorded. "Valid until" date.
- **Reporting:** compliance KPI dashboard, outstanding and overdue lists, CSV/XLSX export, and an activity log with filters and CSV export.
- **Multi-client:** one consultancy manages many client companies. Customer Admins get scoped completions and their own self-serve templates.
- **Not built:** incidents, inspections, actions, training matrix, certificates, bulk import, leavers (deactivation only), API, SSO, native app, billing. Each company is a tenant, and sign-up is built but off.

## 2. Competitor profiles

### Evotix

**Products.** Two tiers:

- **Evotix Professional**, built on Assure: "Simple, mobile-EHS software built for teams that need results without complexity", with a "Simple, low-admin set-up" [S42, S3].
- **Evotix Enterprise**, built on Evotix 360, for "complex, enterprise organizations" [S4, S42].

**Modules by area**

| Area                    | What it offers                                                                                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documents               | Document library: "Store health and safety documentation in one central location". "Reviews & Approvals … ensure documents remain current by assigning review dates" [S15].                                                              |
| Forms                   | "Drag and drop form builder with unlimited templates" [S13]. "Template Builder – Refine best practice templates or develop your own" [S15]. "Full Audit and Asbestos Audit" templates included [S18].                                    |
| Training                | Role requirements, competency matrices, automated enrolment and notifications [S8]. Training matrix reports, certificate storage, escalating reminders, HR-system link [S19]. Comprehension quizzes: **Unverified**.                     |
| Assignment and sign-off | Signatures on incident reports [S11]. **Read-and-understood acknowledgement: Unverified** (not stated on any page read [S3, S7, S13, S19]).                                                                                              |
| Incidents               | Reporting, causal analysis, SIF/PSIF decision tree, "Automate OSHA, RIDDOR, etc. tracking" [S11].                                                                                                                                        |
| Inspections and audits  | Plan and conduct inspections, record findings on site [S3]. Configurable scoring, export to Word, Excel or PDF [S18].                                                                                                                    |
| Actions                 | CAPA with automatic reminders and escalation [S11, S15].                                                                                                                                                                                 |
| Risk and other EHS      | Risk registers, hazards, management of change, permit to work, LOTO, contractor, chemical/SDS, occupational health, drug and alcohol testing, environment, ESG and emissions [S3, S4].                                                   |
| Reporting               | Configurable dashboards (Insights+) [S15]. BI module [S17].                                                                                                                                                                              |
| Integrations            | Inbound and outbound APIs, scheduled file imports, SCIM, Okta and Entra ID [S9]. 64 outbound APIs [S18].                                                                                                                                 |
| Mobile                  | AssureGO+ app works online and offline, with QR codes, photos and GPS [S7]. Workers use it unlicensed: "unlimited, unlicensed user access" [S20].                                                                                        |
| AI (EvoAI)              | Toolbox Talk agent ("Turns risk and workplace assessments into … toolbox talks"), CAPA suggestions, permit checks, hazard detection in photos [S6]. Incident summaries [S11]. **No AI generation of forms or templates is stated** [S6]. |
| Admin                   | "No-code tools to change forms, workflows, dashboards and notifications" (vendor text on G2) [S35]. Implementation runs as seven phases: Fast Start, Traditional or Hybrid [S12].                                                        |

**Customers.** Sectors: manufacturing, mining, energy, construction, logistics and retail [S1]. UK public sector, housing and education [S10]. Customer counts differ by source: 700+ [S15], 800+ [S5] and 900+ [S10]. Packages are sized for organisations of "up to 500 employees" [S14, S16]. Reviewer mix on G2: 15 of 21 are enterprises with more than 1,000 employees [S35].

**Strengths**

- Broad, modular suite.
- Offline mobile app with free worker access [S20].
- Review dates and approval workflows [S15].
- SSO and SCIM [S9].
- Capterra: "It's inexpensive, somewhat customizable, and user-friendly" [S36].

**Weaknesses**

- **Cost and implementation.** Implementation is a separate one-time fee [S42]: £7,750, plus £995/day for changes [S14, S16]. G2 users report "Time to Implement 3 months" and a perceived cost of "$$$$$" [S35].
- **Small teams depend on services.** "I have a small staff that can't dedicate enough time to learn the ins and outs thereby causing us to be highly dependent on their professional services" [S35].
- **Forms are rigid.** "Some of the items in forms are not needed or when wanting to remove them, it can't be done!" [S36]. Another user wants to "create a table we want to have rather than be forced to use one standard" for method statements [S36].
- **UI and reporting.** "Charts are not updated live; it takes 24 hours to display. You have to get a separate license to customize your charts" [S36]. "Can be clunky on the front end for users" [S36]. "The visual interface (look & feel) feels outdated & overly complicated" [S35].
- **Caveat on the review evidence.** The visible G2 reviews date from 2019–2020, under the SAI Global/SAI360 brands, so some may describe the predecessor product. Several Capterra reviews cover StoryShare Learn [S35, S36].

### EcoOnline

**Customers.** "11,000+ high-risk organisations" [S21]. There is a mid-market offer for "companies that are scaling" [S27]. Sectors: construction, manufacturing, retail, transport and utilities [S21]. Reviewer mix on G2: 7 small businesses, 32 mid-market and 8 enterprises [S34]. No SME package is stated.

**Modules by area**

| Area                    | What it offers                                                                                                                                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documents               | "Store, control, and approve safety documents with acknowledgement tracking" [S39]. "Documents" is in the entry Foundation package [S31].                                                                                                                               |
| Forms                   | "Design and deploy inspections, checklists, and audits using flexible, configurable forms" [S39]. "Import multiple checklist types", "Dynamic questions" [S25]. "Plus, use AI to create inspections in seconds" [S25]. "Many different pre-written forms to use" [S40]. |
| Training                | "Training records, competency matrices, certifications, and renewal notifications" [S39]. Training Register is only in the Risk Management tier and above [S31]. A separate LMS offers "500+ courses", a course builder and "AI Quizzer" [S24, S32].                    |
| Assignment and sign-off | Acknowledgement tracking for documents [S39]. Digital signatures in ePermits [S28]. **Signature on document acknowledgement: Unverified.**                                                                                                                              |
| Incidents               | Incidents, hazards and near misses [S30, S31, S39].                                                                                                                                                                                                                     |
| Inspections             | In Foundation. Full audits only from the Compliance tier [S31]. Offline audits [S25].                                                                                                                                                                                   |
| Actions                 | Corrective actions [S25, S39].                                                                                                                                                                                                                                          |
| Risk and other EHS      | Task-based risk assessment from the Risk Management tier [S31, S39]. Chemical/SDS, permits, contractor, lone worker, emergency response, ESG and carbon [S21, S23, S28, S29].                                                                                           |
| Reporting               | Dashboards and analytics [S39]. Power BI database copy [S30]. Custom dashboards run on Looker [S34].                                                                                                                                                                    |
| Integrations            | REST APIs, webhooks, sFTP, CSV and JSON ingest [S30]. SSO, integrations, user imports and data migration are paid add-ons [S39].                                                                                                                                        |
| Mobile                  | iOS and Android app with offline mode [S30, S39]. QR reporting [S23].                                                                                                                                                                                                   |
| AI (EcoOne)             | Assist "reviews what's been captured, identifies what's missing". Advanced Assist "answers from your own policies" [S22].                                                                                                                                               |
| Admin and onboarding    | Standard implementation takes "4–8 weeks per delivery phase" using "best-practice templates". Premium takes "8–12 weeks per delivery phase" [S39]. "Creation of industry-specific content (e.g., specialised risk templates)" is not included [S39].                    |

**Strengths**

- Very broad suite.
- Published tiered price list for UK public buyers [S31].
- Cheap LMS bands [S33].
- AI inspection creation [S25].
- G2 pros include "Easy to Learn (10)", "Easy Form Creation (5)" and "Easy Inspection Workflows (5)" [S34].

**Weaknesses**

- **Contract and fees.** 36-month contracts, with a 15% uplift for shorter terms. A mandatory onboarding fee of 75% of the annual fee [S31]. Many integrations and imports are paid extras [S39].
- **Navigation and speed.** G2 cons include "Unintuitive Navigation (4)", "Limited System Customization (5)", "Manual Employee Sync (3)" and "Limited Report Options (3)" [S34]. Capterra users report "sometimes it takes a little to long to load", "Slowness of the app. Takes forever to upload phots" and slow logins [S40].
- **Setup is heavy for small teams.** "Configuring forms, workflows and permissions for several companies … needed a lot of back-and-forth … Smaller teams without a dedicated admin may find this demanding" [S34].
- **Cost for small firms.** A small-business reviewer: "It's very expensive" [S34]. Others: "Pricing is per module, so costs add up" [S34] and "Cost went up making further use prohibitive" [S40]. One 2–10 employee firm disagrees: "Pricing … is much better for our smaller company" [S40].

### Breathe H&S, Croner BrightSafe and Quentic (checked 2026-12-23)

Checked from the public product pages only. Vendor claims are unverified. Pricing and feature details are as stated on the page, and often missing.

- **Breathe H&S** (BreatheHR module, marked "New") [S43]. Built for people who handle H&S alongside another role: "HR, Operations or Office Managers", with "no specialist training needed". Needs a Breathe HR subscription. Features: incident and near-miss log, risk assessments with "automated review cycles" and AI summaries, document and policy assignment with due dates, reminders and acknowledgement tracking, and First Aider and Fire Warden certification alerts. Consultants can be given limited access.
  - **Price (checked 2026-12-23, [S46]):** the H&S module is a £12/month add-on per business (ex VAT). It needs a core Breathe HR plan, priced per business, not per employee: Micro (1–10 people) £24, Starter (11–20) £44, Regular (21–50) £99, Pro (51–100) £175, Premium (101–150) £419, Plus (151–200) £579 per month. Total H&S cost, core plus module: £36, £56, £111 and £187 per month for the first four tiers. Annual discount about 15% on core only, per a model summary. Contract: "cancel any time", no minimum term stated. 14-day free trial, no card needed.
  - **Claims:** "over 17,000 UK organisations" [S43].
  - **Not stated:** training, inspections, offline mobile, H&S-specific integrations.
  - **Read:** the closest rival on the core loop (assign, acknowledge, remind), and is the lowest-priced option of the three, per business, though it requires core HR. It is a feature of an HR suite, not a specialist H&S tool. Competing for the same small-firm buyer is likely.
- **Croner BrightSafe** (Croner Ltd, UK) [S44]. Croner sells software, advice and content together. BrightSafe covers document and policy storage, expert-written policies, 450+ risk assessment templates, incident recording and investigation, delegated tasks, e-learning and a mobile app for photos and documents. Sells direct to "business owners and senior leaders", small and large UK businesses. Mentions care (CQC), food safety and construction accreditations.
  - **Price:** not on the pricing page. A free demo is offered [S44].
  - **Claims:** "14,000+ businesses"; Google reviews 4.7/5 [S44].
  - **Acknowledgement or sign-off:** not stated. Reporting and inspections are also not stated for BrightSafe. The software-page text was partly a model summary, so re-check before relying on it.
  - **Read:** the strongest threat for small and medium businesses. It has the same "policy plus content plus advice" model that Simon's consultancy has, and it sells directly to businesses at scale. Minato's edge is the sign-off proof and the consultancy multi-client model, which Croner does not state.
- **Quentic Health & Safety** (Germany-first EHS platform) [S45]. Positioned for ISO 45001 and compliance. Features stated: risk assessments with templates and customisable scales, ISO 7010 safety instructions, training and qualification expiry tracking, and job profiles that link people, equipment and qualifications.
  - **Price, target size and customer counts:** not stated. One customer testimonial claims 70% time saved on risk assessments. Logos include Porsche, Pirelli and Arla. Site languages are German, French, Dutch and English.
  - **Acknowledgement or sign-off, incidents, inspections, actions and offline:** not stated on this page. Linked sub-pages were not checked.
  - **Read:** an enterprise and manufacturing-style suite, at the top of the market like Evotix. Not a direct threat to a UK small-business or consultancy buyer. Its risk-assessment and qualifications features are relevant to the RA work.

**What this changes:**

1. The market has more low-cost options than the two suites in this review. Breathe's H&S, with core HR, costs £36/month for 1–10 people and £56 for 11–20 (ex VAT). Croner's free tier sets a floor on price. Minato's proposed £25–99/month for a direct business is close to Breathe's range, so the comparison matters.
2. Acknowledgement is now a feature of an HR suite. Minato's case has to rest on the proof of understanding (questions, signature, immutable PDF) and the consultancy model, not on acknowledgement alone.
3. Croner shows that a consultancy can sell software directly. The consultancy reseller model in the SaaS plan needs a clear answer to that.

## 3. Feature matrix

Key: Yes / Partial / No / Unverified (not found on public pages).

| Area         | Feature                                             | Minato                      | Evotix                                           | EcoOnline                                                |
| ------------ | --------------------------------------------------- | --------------------------- | ------------------------------------------------ | -------------------------------------------------------- |
| Documents    | Central document library                            | Yes                         | Yes [S15]                                        | Yes [S31, S39]                                           |
| Documents    | Version history and change reasons                  | Yes                         | Unverified                                       | Unverified                                               |
| Documents    | Review dates and approval workflow                  | Yes                         | Yes [S15, S17]                                   | Partial (approval) [S39]                                 |
| Documents    | Upload Word/PDF as the document itself              | Yes                         | Partial (library) [S15]                          | Partial [S39]                                            |
| Forms        | Form/template builder                               | Yes                         | Yes [S13]                                        | Yes [S39]                                                |
| Forms        | Starter template library                            | No                          | Yes [S15, S18]                                   | Yes [S39, S40]                                           |
| Forms        | **AI-generated forms or templates**                 | No                          | No (not stated) [S6]                             | Partial (inspections) [S25]                              |
| Training     | Training matrix / register                          | No                          | Yes [S19]                                        | Yes (tier 2+) [S31, S39]                                 |
| Training     | Certificate expiry tracking                         | No                          | Yes [S19]                                        | Yes [S39]                                                |
| Training     | LMS / e-learning courses                            | No                          | Partial [S8]                                     | Yes (separate product) [S24, S33]                        |
| Training     | Comprehension quiz                                  | Yes (manual and AI)         | Unverified                                       | Partial (LMS only) [S24]                                 |
| Assignments  | Assign by company, person or job role               | Yes                         | Partial (training) [S8]                          | Partial (training) [S24]                                 |
| Assignments  | Auto-enrol new starters                             | Yes                         | Partial (training) [S8]                          | Partial [S24]                                            |
| Assignments  | Recurring re-sign-off                               | Yes                         | Partial (review dates) [S19]                     | Partial (renewal notifications) [S39]                    |
| Sign-off     | Document acknowledgement by workers                 | Yes                         | Unverified                                       | Yes [S39]                                                |
| Sign-off     | Signature and immutable signed PDF with audit trail | Yes                         | Unverified                                       | Unverified                                               |
| Sign-off     | Shared-device sign-off for no-email workers         | Yes (kiosk)                 | Partial (QR forms) [S17]                         | Partial (QR reporting) [S23]                             |
| Incidents    | Incident and near-miss reporting                    | No                          | Yes [S11]                                        | Yes [S39]                                                |
| Incidents    | RIDDOR tracking                                     | No                          | Yes [S11]                                        | Unverified                                               |
| Inspections  | Inspections and audits                              | No                          | Yes [S18]                                        | Yes [S25, S31]                                           |
| Actions      | Corrective actions                                  | No                          | Yes [S15]                                        | Yes [S39]                                                |
| Risk         | Risk assessment with scoring                        | Partial (document only)     | Yes [S3]                                         | Yes (tier 2+) [S31, S39]                                 |
| Reporting    | Compliance KPI dashboard                            | Yes                         | Yes [S15]                                        | Yes [S39]                                                |
| Reporting    | Custom dashboards / BI                              | No                          | Yes (extra licence) [S15, S36]                   | Yes [S30, S34]                                           |
| Reporting    | CSV/XLSX export                                     | Yes                         | Yes [S18]                                        | Partial (data feeds) [S30]                               |
| Reporting    | Activity audit log                                  | Yes                         | Unverified                                       | Unverified                                               |
| Integrations | API and webhooks                                    | No                          | Yes [S9]                                         | Yes (integration services extra) [S30, S39]              |
| Integrations | SSO                                                 | No                          | Yes [S9, S16]                                    | Partial (paid add-on) [S39]                              |
| Integrations | HR sync / bulk user import                          | No                          | Yes [S9, S19]                                    | Partial (manual sync reported; imports extra) [S34, S39] |
| Mobile       | Native app with offline                             | No (web only)               | Yes [S7]                                         | Yes [S30, S39]                                           |
| Admin        | Managing many companies from one account            | Yes                         | Unverified                                       | Partial (multi-entity, setup-heavy) [S34]                |
| Admin        | Client self-serve admin                             | Yes                         | Unverified                                       | Unverified                                               |
| Admin        | Self-serve signup and trial                         | No                          | Partial (2-week, 10-user trial on request) [S17] | Partial (sandbox on request) [S30]                       |
| Compliance   | Legal register                                      | No                          | Yes [S4, S9]                                     | Unverified                                               |
| Compliance   | COSHH/SDS                                           | Partial (template category) | Yes [S4]                                         | Yes [S23]                                                |
| Compliance   | Permits, contractors, lone worker, ESG              | No                          | Yes [S4]                                         | Yes [S28, S29]                                           |
| AI           | AI assistance                                       | Partial (questions only)    | Yes [S6]                                         | Yes [S22]                                                |

### Simon's unmet needs, checked explicitly

| Need                                        | Evotix                                                                                                                                     | EcoOnline                                                                                                                                                                                                                                                          | Minato today                                                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Slow interface                              | **Missing.** Charts take 24 hours to update. The front end is "clunky", and a small team had to rely on professional services [S35, S36].  | **Partly covered.** Users call it "Easy to Learn", but report slow loading, slow photo uploads and slow logins, plus "Unintuitive Navigation" [S34, S40].                                                                                                          | Not measured. There is no performance budget.                                                                                           |
| Creating online forms is slow and laborious | **Partly covered.** Drag-and-drop builder and templates [S13, S15]. But unneeded form items can't be removed, and layouts are fixed [S36]. | **Partly covered.** G2 lists "Easy Form Creation" [S34]. But forms for several companies "needed a lot of back-and-forth" [S34], and renaming a field label "CREATED AN ENTIRELY NEW FIELD" [S40]. Specialised templates are not included in implementation [S39]. | **Partly covered.** The builder is manual, field by field. Word upload avoids building a form, but the result is not a structured form. |
| Templates auto-generated                    | **Missing.** EvoAI makes toolbox talks, not forms [S6].                                                                                    | **Partly covered.** AI creates inspections [S25], and pre-written and best-practice forms exist [S39, S40]. Generating a form from an existing document is not stated.                                                                                             | **Missing.** AI suggests questions only. Document Intelligence is provisioned but unused.                                               |

Neither competitor fully covers any of the three needs. The review evidence shows that both put the form-setup burden on the customer or on paid services. Auto-generation is the clearest opening.

### Where Minato is already ahead, or competitors charge more

- **Read, understand and sign in one flow.** Minato combines comprehension questions, a drawn signature and an immutable signed PDF. EcoOnline tracks acknowledgement [S39], but its quizzes sit in a separately priced LMS [S24, S33]. A signed-record trail is not stated for either competitor.
- **Kiosk sign-off for no-email workers.** Neither competitor states a shared-device sign-off; both offer QR reporting only [S17, S23].
- **Consultancy model.** One account manages many clients, and Customer Admins self-serve. EcoOnline supports several entities, but a reviewer found that setup demanding [S34]. Neither states client self-serve.
- **Word fill-and-return.** Not stated for either competitor.
- **Job-role assignment, auto-enrolment and recurring sign-off in the core product.** EcoOnline's Training Register starts at its second tier (£7,000 vs £5,408 for 100 workers) and audits at its third [S31]. Evotix sells training as a separate module [S19].
- **No implementation fee or long contract.** Compare Evotix's £7,750 implementation fee [S14] with EcoOnline's 75% onboarding fee and 36-month term [S31].
- **Stable field identity.** Minato's form fields are keyed by `id`, so renaming a label keeps the field's data. Contrast the EcoOnline complaint [S40].

## 4. Top 10 gaps to close

Ranked by how often the gap appears across competitors, weighted by how much a small consultancy and its clients need it. Effort is S, M or L.

1. **AI template generation from a Word/PDF document or a short prompt.**
   - Why: Simon's top stated need. EcoOnline only offers this for inspections [S25], and both vendors leave template creation to the customer or to paid services [S36, S39].
   - Who: the consultancy, and Customer Admins building self-serve templates.
   - Effort: **M**. The FormField schema, the LLM pipeline for questions (ADR-011), Gotenberg text extraction and Document Intelligence (for scans) already exist. Output goes through a human review gate.
   - Fit: **Yes, core.**
2. **Speed as a feature.**
   - Why: Simon's first complaint. Users of both competitors report slow loading, slow uploads or slow charts [S36, S40].
   - What: a performance budget (page loads and interactions in under a second), faster builder ergonomics (paste a list into fields, duplicate, keyboard reorder, field presets), and copying a template to many clients in one step.
   - Who: everyone.
   - Effort: **M**.
   - Fit: **Yes, core.**
3. **Training / sign-off matrix with export.**
   - Why: both competitors have one [S19, S39], and auditors ask for it.
   - Who: Customer Admins and the consultancy.
   - Effort: **S–M**. It is a read model only (core-gaps 2.3).
   - Fit: **Yes.**
4. **Bulk user import and leavers.**
   - Why: both competitors offer imports or HR sync [S9, S30]. Even so, EcoOnline users complain of "Manual Employee Sync" [S34]. Onboarding 60 staff by hand is the slow part.
   - Who: Customer Admins.
   - Effort: **S–M** (core-gaps 2.5).
   - Fit: **Yes.**
5. **Certificate and training records with expiry.**
   - Why: both competitors have them [S19, S39].
   - Who: client companies (CSCS, first aid, IPAF).
   - Effort: **M**. Reuses recurring expiry.
   - Fit: **Yes.**
6. **Starter template library by sector.**
   - Why: both competitors ship templates [S18, S39]. Users call pre-written forms a "Big time saver" [S40].
   - Who: new tenants.
   - Effort: **S**. Seed from `example_docs/`, then pair with gap 1.
   - Fit: **Yes.**
7. **Inspections and checklists.**
   - Why: in both suites, including EcoOnline's entry tier [S31].
   - Who: client companies.
   - Effort: **M–L**. Reuses the form builder, PDF output and scheduling.
   - Fit: **Partial.** Keep it to scheduled checklists with photos and pass/fail.
8. **Corrective actions.**
   - Why: in both suites [S15, S39]. Ties together failed inspection items and risk-assessment actions.
   - Who: Customer Admins.
   - Effort: **M**.
   - Fit: **Partial.** Owner, due date and close-out only.
9. **Incident and near-miss form with a RIDDOR flag.**
   - Why: in both suites and EcoOnline's entry tier [S11, S31].
   - Who: client companies.
   - Effort: **M**.
   - Fit: **Partial.** A QR-linked form and a deadline countdown, not an investigation suite.
10. **Installable PWA with offline sign-off and checklists.**
    - Why: both suites have offline native apps [S7, S30].
    - Who: site workers.
    - Effort: **M–L**.
    - Fit: **Yes, as a PWA.** No native app.

## 5. Features to leave out, simplify or hide

- **Leave out:**
  - ESG and carbon accounting
  - Permit to work
  - SDS authoring
  - Lone-worker monitoring
  - Occupational health and drug testing
  - Process safety and management of change
  - Behaviour-based observations
  - Advanced root-cause analysis

  These are what push EcoOnline's tiers up to £32k/yr [S31] and Evotix's package to £37.5k/yr [S16]. Small clients rarely need them.

- **Leave out:** a custom BI or dashboard builder. Fixed compliance KPIs plus export are enough. Evotix sells chart customisation as an extra licence, and EcoOnline users find custom dashboards complicated [S34, S36].
- **Leave out:** a configurable workflow engine. Fixed, opinionated flows are what make the product fast to learn. One Evotix user "reverted back to out of box functionality" after years of custom fields [S35].
- **Defer:** SSO, SCIM, a public API and LMS/SCORM content. Offer these as Enterprise add-ons later.
- **Simplify:**
  - **Reviewer approval (P25)** blocks a solo consultant: the requester cannot approve their own change. Make it an opt-in tenant setting, off by default.
  - **Plain Save vs Publish:** hide the distinction behind a single "Publish update" button with an optional reason.
  - **Version diffs:** show them on demand, not by default.

## 6. Pricing

### Competitor price points

| Vendor and plan                               | Price (excl. VAT)                                                                                                                                                                | Unit                                                               | Contract and fees                                                                                                                        | Source          |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| EcoOnline EHS Foundation                      | £5,408 (100 workers, 5 sites); £7,511 (200 workers, 10 sites); £13,389 (500 workers, 15 sites) per year                                                                          | Protected workers + sites, by package tier                         | 36-month term (+15% if shorter). Onboarding fee = 75% of the annual fee. Implementation takes 4–12 weeks per phase.                      | [S31, S39]      |
| EcoOnline Risk Mgmt / Compliance / Excellence | £7,000 / £11,357 / £12,980 per year (100 workers, 5 sites)                                                                                                                       | As above                                                           | As above                                                                                                                                 | [S31]           |
| EcoOnline LMS                                 | £885 (≤25 workers), £1,500 (≤50), £1,770 (≤100), £3,700 (≤500) per year                                                                                                          | Worker bands                                                       | 36-month term (+15% if shorter). Onboarding fee = 10% of the annual fee.                                                                 | [S33]           |
| EcoOnline add-on services                     | Training £1,400/day remote, £2,400/day onsite; professional services £1,250/day. SSO, imports and integrations extra.                                                            | Per day                                                            | One-off                                                                                                                                  | [S31, S39]      |
| Evotix Assure Core & Safety App               | £9,995 per year + £7,750 implementation                                                                                                                                          | Per module; 50 management seats; organisations up to 500 employees | Extra seats £995 per 50. Data import from £3,000. Minimum term **Unverified**: the vendor only says "flexible commercial options" [S42]. | [S14, S42]      |
| Evotix Safety Management Package              | £37,500 per year + £7,750 implementation                                                                                                                                         | Package; 50 seats; unlimited mobile users                          | Implementation £14,850 for 5–6 modules, £20,000 for 7+. Changes £995/day.                                                                | [S16]           |
| Evotix training                               | From £950/day                                                                                                                                                                    | Per day                                                            | One-off                                                                                                                                  | [S14]           |
| Public websites                               | No prices. Evotix pricing depends on "users, sites, selected modules and implementation scope" [S42]; EcoOnline's "will depend on the features, users, and customisation" [S23]. |                                                                    |                                                                                                                                          | [S23, S38, S42] |

These are UK G-Cloud 15 public-sector list prices, dated January 2026. Commercial quotes may differ (Unverified).

**What it means for a small buyer**

- **EcoOnline Foundation, 100 workers:** £9,464 in year one, or about £20.3k over the 36-month minimum.
- **Evotix Core, 100 workers:** £17,745 in year one [S14].
- **EcoOnline LMS, 25 workers:** £885 per year (about £74/month) [S33]. This is the nearest like-for-like to Minato's core loop.
- **Consultancy with 100 clients:** if each client bought even the cheapest suite tier, the clients would pay hundreds of thousands of pounds in total.

### Suggested lean Minato band

This is consistent with the placeholders in [SaaS and pricing](./saas-and-pricing.md).

- **Direct small business:**
  - ≤25 workers: **£25–39/month**.
  - ≤100 workers: **£59–99/month**.
  - Monthly or annual billing, with no setup fee and no minimum term.
  - At ≤25 workers this undercuts EcoOnline LMS by about 50% or more, and the suites by over 90%.
- **Consultancy:**
  - **£149–249/month** including 10 client companies.
  - Then **about £5–10 per extra client per month**. At 100 clients that totals about £600–1,100/month.
  - Simon can resell inside his retainer.

**This band depends on these assumptions:**

1. Hosting cost per tenant stays under about £5/month once off free tiers. Not yet estimated (SaaS prerequisite 7).
2. Onboarding is self-serve, with AI template generation and a starter library replacing paid implementation.
3. AI, SMS and email are metered against per-plan quotas.
4. Client workforces average 30 workers or fewer.
5. Support is email and docs only.
6. There is no native app.
7. G-Cloud list prices reflect what small commercial buyers are quoted (Unverified).

## 7. Open questions and unverified items

- **Quality of the review evidence.**
  - Most reviews were invited by the vendor and rewarded with gift cards [S34, S40].
  - The visible Evotix G2 reviews date from 2019–2020, under the SAI Global/SAI360 brands, and partly describe GRC products [S35].
  - The Evotix Capterra listing mixes in StoryShare Learn reviews [S36].
  - EHS Reviews [S37] could not be read: the saved copy held only page assets.
- **Evotix acknowledgement and signed records.** Not found. Confirm in a demo before claiming them as Minato differentiators.
- **EcoOnline acknowledgement mechanism.** EcoOnline states "acknowledgement tracking" [S39]. Whether it captures a signature, a quiz or a signed PDF is Unverified.
- **EcoOnline "AI to create inspections":** the input (prompt or document) and the review step are not stated [S25].
- **Evotix minimum contract term:** not stated ("flexible commercial options" [S42]). Its knowledge base is for licensed users only [S14].
- **Which product Simon used:** the "existing competitor software" Simon finds slow is not named. Is it one of these two, or another (Citation, BrightSafe)?
- **What "slow" means:** page load times, or the number of clicks per task? This decides whether gap 2 is performance work or UX work.
- **Minato's own speed:** not measured. Benchmark key flows (create template, assign, sign) before claiming "faster".

## Sources (all accessed 2026-12-07)

| #   | Source                                                                                     | URL                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | Evotix homepage                                                                            | https://www.evotix.com/                                                                                                                                    |
| S2  | Evotix pricing page                                                                        | https://www.evotix.com/pricing                                                                                                                             |
| S3  | Evotix Professional (Assure)                                                               | https://www.evotix.com/solutions/evotix-assure                                                                                                             |
| S4  | Evotix solutions                                                                           | https://www.evotix.com/solutions                                                                                                                           |
| S5  | Evotix platform                                                                            | https://www.evotix.com/platform                                                                                                                            |
| S6  | EvoAI                                                                                      | https://www.evotix.com/evo-ai                                                                                                                              |
| S7  | Evotix mobile                                                                              | https://www.evotix.com/platform/mobile                                                                                                                     |
| S8  | Evotix training management                                                                 | https://www.evotix.com/solutions/safety/training-management                                                                                                |
| S9  | Evotix integrations                                                                        | https://www.evotix.com/integrations                                                                                                                        |
| S10 | Evotix case studies                                                                        | https://www.evotix.com/resources/case-studies                                                                                                              |
| S11 | Evotix incident management                                                                 | https://www.evotix.com/solutions/safety/incident-management                                                                                                |
| S12 | Evotix services                                                                            | https://www.evotix.com/services                                                                                                                            |
| S13 | G-Cloud: Evotix Assure Core and Safety App                                                 | https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/818505838683249                                                               |
| S14 | Evotix Core pricing PDF (Jan 2026)                                                         | https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-15/documents/579651/818505838683249-pricing-document-2026-01-30-0942.pdf            |
| S15 | Evotix Core service definition PDF                                                         | https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-15/documents/579651/818505838683249-service-definition-document-2026-01-29-1601.pdf |
| S16 | Evotix Safety Management Package pricing PDF (Jan 2026)                                    | https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-15/documents/579651/255447048475138-pricing-document-2026-01-30-0956.pdf            |
| S17 | G-Cloud: Evotix H&S Management Package                                                     | https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/255447048475138                                                               |
| S18 | G-Cloud: Evotix Safety Auditing                                                            | https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/125581833357303                                                               |
| S19 | G-Cloud: Evotix People and Training                                                        | https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/776866966463859                                                               |
| S20 | Evotix Environmental Assessment pricing PDF (2024)                                         | https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-14/documents/579651/587723750689277-pricing-document-2024-05-03-1704.pdf            |
| S21 | EcoOnline homepage                                                                         | https://www.ecoonline.com/                                                                                                                                 |
| S22 | EcoOnline AI                                                                               | https://www.ecoonline.com/ai/                                                                                                                              |
| S23 | EcoOnline EHS software                                                                     | https://www.ecoonline.com/ehs-software/                                                                                                                    |
| S24 | EcoOnline LMS                                                                              | https://www.ecoonline.com/safety-learning-management-system/training-content-core/                                                                         |
| S25 | EcoOnline audits and inspections                                                           | https://www.ecoonline.com/ehs-software/audit-management-software-inspections/                                                                              |
| S26 | EcoOnline case studies                                                                     | https://www.ecoonline.com/case-studies/                                                                                                                    |
| S27 | EcoOnline mid-market                                                                       | https://www.ecoonline.com/mid-market-ehs-software/                                                                                                         |
| S28 | EcoOnline control of work                                                                  | https://www.ecoonline.com/ehs-software/control-of-work/                                                                                                    |
| S29 | EcoOnline lone worker app                                                                  | https://www.ecoonline.com/ehs-software/lone-worker/lone-worker-app/                                                                                        |
| S30 | G-Cloud: EcoOnline EHS                                                                     | https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/898936182374539                                                               |
| S31 | EcoOnline EHS pricing PDF (Jan 2026)                                                       | https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-15/documents/705150/898936182374539-pricing-document-2026-01-23-1756.pdf            |
| S32 | G-Cloud: EcoOnline LMS                                                                     | https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/396154487886140                                                               |
| S33 | EcoOnline LMS pricing PDF (Jan 2026)                                                       | https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-15/documents/705150/396154487886140-pricing-document-2026-01-23-1755.pdf            |
| S34 | G2: EcoOnline reviews (4.3/5, 47 reviews; saved copy, page updated 2026-11-27)             | https://www.g2.com/products/ecoonline/reviews                                                                                                              |
| S35 | G2: Evotix reviews (3.9/5, 21 reviews; saved copy, page updated 2026-11-27)                | https://www.g2.com/products/evotix/reviews                                                                                                                 |
| S36 | Capterra: Evotix (16 reviews; saved copy, page updated 2026-10-19)                         | https://www.capterra.com/p/249471/Assure/                                                                                                                  |
| S37 | EHS Reviews: Evotix (search summary only)                                                  | https://ehsreviews.com/evotix-review/                                                                                                                      |
| S38 | EcoOnline /pricing (no pricing content)                                                    | https://www.ecoonline.com/pricing                                                                                                                          |
| S39 | EcoOnline EHS service definition PDF (G-Cloud 15, Jan 2026; text supplied by the user)     | https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-15/documents/705150/898936182374539-service-definition-document-2026-01-28-1413.pdf |
| S40 | Capterra: EcoOnline reviews (125 reviews; saved copy, page updated 2026-11-20)             | https://www.capterra.com/p/127198/eCompliance-Safety-Software/reviews/                                                                                     |
| S41 | Capterra UK: EcoOnline (saved copy)                                                        | https://www.capterra.co.uk/software/127198/ecompliance-safety-software                                                                                     |
| S42 | Evotix pricing request page (saved copy)                                                   | https://www.evotix.com/pricing-request                                                                                                                     |
| S43 | Breathe H&S product page (checked 2026-12-23)                                              | https://www.breathehr.com/en-gb/hr-software/health-and-safety-tool                                                                                         |
| S44 | Croner: home, BrightSafe software and pricing pages (checked 2026-12-23)                   | https://croner.co.uk, https://croner.co.uk/services/health-safety/software/, https://croner.co.uk/services/pricing                                         |
| S45 | Quentic Health & Safety product page (checked 2026-12-23)                                  | https://www.quentic.com/software/health-safety                                                                                                             |
| S46 | Breathe HR pricing page (checked 2026-12-23; page truncated, add-on labels partly unclear) | https://www.breathehr.com/en-gb/hr-software/hr-software-prices                                                                                             |

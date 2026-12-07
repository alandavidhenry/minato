# Roadmap: market features and automations

## Features from other platforms

Three kinds of product in the market: **inspection and checklist apps** (SafetyCulture/iAuditor), **full EHS suites** (EcoOnline, Evotix, Ideagen, Donesafe, Notify), and **consultancy-bundled SME platforms** (Citation, Peninsula/BrightSafe, Alcumus). Minato sits nearest the third, but is sold _to_ consultancies rather than _by_ one.

| Feature                                                                       | Seen in                    | Fit                                                            | Notes                                                                                                                                                 |
| ----------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inspections and checklists (scheduled, pass/fail/N-A, photos, scoring)        | SafetyCulture, most suites | **Strong.** `example_docs/` has MEWP and All Areas inspections | A _finding_, not an _acknowledgement_. Reuses the form builder, PDF, scheduling and reminders.                                                        |
| Actions and corrective action tracking (owner, due date, evidence, close-out) | All suites                 | **Strong.** RA "further actions" are untracked today           | Ties everything together. Failed inspection items, RA actions, incidents and visit findings all create actions.                                       |
| Consultant site-visit reports                                                 | Citation, Alcumus          | **Strong, unique to consultancies.** Core billable work        | Audit on site → photos → findings → branded PDF emailed → findings become client actions. Makes the platform the consultancy's delivery tool.         |
| Training and certificate records (CSCS, first aid, IPAF, PASMA, FLT; expiry)  | BrightSafe, most suites    | **Strong.** Same "competent and in date?" question             | Upload certificate, set expiry, get reminders. Feeds the matrix. Builds on recurring expiry.                                                          |
| Incident and near-miss reporting, incl. RIDDOR                                | Notify, all suites         | **Adjacent**, high demand                                      | QR on kiosk or poster opens a short form. Flags RIDDOR categories with 10/15-day countdowns. Keep it a form and workflow, not an investigation suite. |
| Risk assessment builder with 5×5 matrix                                       | BrightSafe, Citation       | **Strong.** RA templates already in `example_docs/`            | Computed score field (likelihood × severity → colour) and residual risk.                                                                              |
| Asset and equipment register (PAT, LOLER, extinguishers; QR)                  | SafetyCulture, Elogbooks   | Adjacent                                                       | QR opens inspection history. Pairs with inspections. Later.                                                                                           |
| COSHH register with SDS storage                                               | Most suites                | Adjacent                                                       | COSHH starter template exists. Later.                                                                                                                 |
| Contractor pre-qualification                                                  | Alcumus, Donesafe          | Adjacent                                                       | Certificate-expiry feature applied to companies. Enterprise.                                                                                          |
| Permit to work                                                                | Enterprise suites          | Out of scope                                                   | Heavy, low fit for SMEs.                                                                                                                              |
| Legal register and legislation update feed                                    | Consultancies, Barbour     | Adjacent                                                       | Consultancy tenant publishes updates linked to affected templates.                                                                                    |
| Mobile app and offline                                                        | SafetyCulture              | Later                                                          | PWA first. Native only if inspections take off.                                                                                                       |
| SSO (Entra, Google)                                                           | Enterprise tiers           | Enterprise                                                     | NextAuth provider swap is modest.                                                                                                                     |
| Integrations (Teams/Slack, HRIS sync, API and webhooks)                       | Mid and enterprise         | Higher tiers                                                   | HR sync removes the leavers and starters burden.                                                                                                      |

## Automations

⚙️ = rules-based (cron or event). 🤖 = AI-assisted with a human-review gate. AI output is never auto-published.

**For the consultancy**

| Automation                                                                                 | Type | Saves                                                                        |
| ------------------------------------------------------------------------------------------ | ---- | ---------------------------------------------------------------------------- |
| Template review reminders and one-click "Reviewed, no changes"                             | ⚙️   | Review-date spreadsheets                                                     |
| Monthly branded compliance report per client, emailed to the customer admin, CC consultant | ⚙️   | Hours of reporting. Also shows the client the value every month (retention). |
| Weekly chase-list digest: top overdue across clients                                       | ⚙️   | Daily checking of outstanding                                                |
| Legislation update → likely-affected templates (keyword or AI match)                       | 🤖   | Re-reading the library after each HSE change                                 |
| Draft RA or method statement from a short task description, in the tenant's own style      | 🤖   | First-draft time                                                             |
| Scanned paper form → structured record (Document Intelligence already provisioned)         | 🤖   | Re-typing historic records. Also fixes the scanned-PDF gap for questions.    |
| Site-visit findings → client actions with due dates                                        | ⚙️   | Writing up and chasing                                                       |

**For the client company (Customer Admin)**

| Automation                                                                                                | Type | Saves                           |
| --------------------------------------------------------------------------------------------------------- | ---- | ------------------------------- |
| Recurring re-sign-off and certificate expiry reminders                                                    | ⚙️   | Annual refresher tracking       |
| Escalation chain: overdue X days → line manager, Y → customer admin, Z → consultant (tenant-configurable) | ⚙️   | Manual chasing                  |
| Onboarding packs auto-assigned on user creation or HR sync                                                | ⚙️   | Remembering what starters need  |
| Leaver detected → removed from outstanding                                                                | ⚙️   | Stats polluted by leavers       |
| Weekly team digest ("3 overdue, 2 expiring")                                                              | ⚙️   | Logging in to check             |
| Scheduled inspections with missed-inspection alerts; failed item creates an action                        | ⚙️   | Paper checklists nobody reviews |
| RIDDOR deadline countdown                                                                                 | ⚙️   | Missing statutory deadlines     |

**For the worker**

| Automation                                                                           | Type | Saves                                   |
| ------------------------------------------------------------------------------------ | ---- | --------------------------------------- |
| SMS or WhatsApp reminders with a magic link, for no-email workers (ACS supports SMS) | ⚙️   | Relying on managers to pass messages on |
| Translation and read-aloud                                                           | 🤖   | Misunderstood safety documents          |
| Plain-English key-point summary                                                      | 🤖   | Reading a 20-page policy                |
| iCal feed of due dates                                                               | ⚙️   | Forgotten deadlines                     |

**Cost note:** SMS and AI have real per-use cost, and ACS free email is 100/day. Meter per tenant and tie to plan quotas, so the free tier cannot create a bill.

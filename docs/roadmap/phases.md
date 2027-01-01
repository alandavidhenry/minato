# Roadmap: phases and open questions

Status is marked on each item: **built**, **partly built** or **not built**. Open gaps are in [future considerations](../future-considerations.md).

## Phase 0: SaaS foundations (required before charging)

1. Multi-tenancy enforcement and cross-tenant tests: **built**. Each company is a tenant ([ADR-016](../decisions/016-company-is-the-tenant.md)).
2. Entitlements layer and plan model: **partly built**. `trial` and `full` plans set the AI and library limits in `src/lib/entitlements.ts`. Worker, company, SMS and storage limits are not built.
3. Stripe Billing, customer portal and webhooks: **not built**.
4. Self-serve signup, onboarding wizard, seeded starter library: **partly built**. Sign-up is built and off until `SIGNUP_ENABLED` is set. The wizard and the seeded library are not.
5. Legal pages, DPA, privacy policy, GDPR erasure and anonymisation: **partly built**. `/terms` (a draft) and `/privacy` exist. The DPA and erasure are not built.
6. Move infrastructure off free tiers, add monitoring, estimate cost per tenant: **not built**.

## Phase 1: release-ready core gaps (with Phase 0, or just after)

1. User status (leavers) and bulk CSV import (2.5): **partly built**. Deactivation is built. Import and a `left` status are not.
2. Escalation chains and configurable reminder schedule: **not built**. The reminder schedule is commented out in the workflow.
3. Training matrix and export (2.3): **not built**.
4. Weekly digests (consultant and customer admin): **not built**.
5. Known small gaps (2.10): open.

## Phase 2: first 3–6 months after release (upsell)

1. Compliance pack export (2.4)
2. Tamper-evident hash, verification QR, IP and UA (2.8). IP and user agent are built. The hash and QR are not.
3. Onboarding packs (2.6)
4. Group and toolbox-talk sign-off (2.7)
5. Certificate and training records with expiry
6. Automated monthly client compliance reports (consultancy)
7. White-label logo and colours
8. SMS reminders (metered)

## Phase 3: expansion modules (6–12 months, demand-driven)

1. Inspections and checklists (start from `example_docs/` MEWP and All Areas)
2. Actions and corrective action tracking
3. Consultant site-visit audits with branded reports
4. Risk-assessment 5×5 field type: **built** as the risk assessment type, with the 5×5 matrix in `src/lib/risk-matrix.ts`.
5. Translations, read-aloud and key-point summaries (AI, human-approved)
6. PWA and offline inspections

## Phase 4: later or enterprise (only on demand)

Incident and RIDDOR, asset register, COSHH register, contractor pre-qualification, SSO, API and webhooks, HR integrations, Azure locked immutability, legislation broadcasts, template marketplace.

## Open questions (validate with Simon and 3–5 prospects)

1. Which documents do clients re-sign annually, versus only on revision? Validates recurring sign-off as top priority.
2. How many client companies in year 1? Would Simon pay per client or pass the cost on?
3. What share of workforces have no email? Decides whether kiosk and SMS belong in the entry tier.
4. Do clients run paper inspections today (daily vehicle, MEWP, forklift)? If so, inspections move up to Phase 2.
5. Which languages are most common among workforces?
6. What do clients pay today for H&S software or retainers?
7. Does any sector require qualified e-signatures, versus the audit-trail approach? (Also open in [future considerations](../future-considerations.md).)
8. Would Simon sell his template library to other consultancies or businesses?

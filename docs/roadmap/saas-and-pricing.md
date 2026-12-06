# Roadmap: SaaS prerequisites and subscription model

## Phase 0 prerequisites (before charging anyone)

None is customer-visible. All of them block a subscription launch.

1. **Multi-tenancy enforcement.** `tenantId` exists but is not enforced. Scope every query, consider Postgres RLS as a backstop, put tenant context in the JWT. The largest and riskiest piece. Cross-tenant access tests on every route. See [ADR-007](../decisions/007-multi-tenancy-shared-database.md).
2. **Self-serve signup and onboarding wizard.** Create tenant, choose consultancy or single business, seed starter templates, invite users, send a sample assignment.
3. **Billing (Stripe).** Subscriptions, hosted checkout, customer portal, webhooks → `Tenant.plan` and `subscriptionStatus`, trials, Stripe Tax for UK VAT.
4. **Entitlements.** `getEntitlements(tenantId)` returns limits and flags. Checked authoritatively in API routes, and in the UI for hiding or upselling. Usage counters: workers, companies, AI calls, SMS, storage.
5. **Downgrade and cancellation rules.** Never delete or lock away signed records (§6.4).
6. **White-labelling** (consultancy tier): logo, brand colour (override `--brand`), email sender name, later custom domain.
7. **Infrastructure off free tiers.** F1 (60 CPU-min/day), Neon free and 100 emails/day will not survive paying customers. Budget B1, paid Neon (or Flexible Server), and ACS pay-as-you-go. Estimate cost per tenant.
8. **Legal and trust:** terms, privacy policy, DPA (employee personal data), sub-processor list (Azure, Neon, Stripe, AI provider), cookie notice.
9. **Operations:** error monitoring (Sentry or App Insights), status page, help or knowledge base, changelog, full data export on cancellation.

## Subscription model

**Buyers:** _consultancies_ (manage many client companies, may bundle into retainers) and _direct businesses_ (one company). Both are a `Tenant` with a plan. A direct business is a tenant whose plan allows one company. One product, not two.

**Value metric:** per-user pricing punishes the no-email workforce Minato suits best. Price by **active worker bands** (direct) and **client company bands** (consultancy). Admin seats stay generous.

**Tiers (placeholders, to validate with Simon and prospects, not researched prices):**

|                                                                                              | Free             | Essentials     | Professional     | Consultancy                   | Enterprise                  |
| -------------------------------------------------------------------------------------------- | ---------------- | -------------- | ---------------- | ----------------------------- | --------------------------- |
| Indicative price                                                                             | £0               | ~£29–39/mo     | ~£79–119/mo      | ~£149/mo base, bands          | Custom                      |
| For                                                                                          | Trying it        | Small business | Growing business | H&S consultancies             | Large orgs and groups       |
| Companies                                                                                    | 1                | 1              | 1                | 10 incl., then bands          | Unlimited                   |
| Active workers                                                                               | 10               | 50             | 250              | By band or pooled             | Unlimited                   |
| Admin users                                                                                  | 1                | 3              | 10               | Unlimited staff, 1 per client | Unlimited                   |
| Active templates                                                                             | 5                | Unlimited      | Unlimited        | Unlimited, push to clients    | Unlimited                   |
| Form builder, upload, e-signature, signed PDFs, comprehension questions, email and reminders | ✅               | ✅             | ✅               | ✅                            | ✅                          |
| Versioning and change log                                                                    | Latest only      | ✅             | ✅               | ✅                            | ✅                          |
| Job-role targeting, auto-enrol, kiosk sign-off                                               | —                | ✅             | ✅               | ✅                            | ✅                          |
| Recurring re-sign-off, training matrix + export                                              | Matrix view only | ✅             | ✅               | ✅                            | ✅                          |
| Bulk import, leavers, onboarding packs, certificates, toolbox talks                          | —                | ✅             | ✅               | ✅                            | ✅                          |
| Compliance pack, verification QR                                                             | —                | —              | ✅               | ✅                            | ✅                          |
| Escalation chains, configurable reminders, inspections, incidents                            | —                | —              | ✅               | ✅                            | ✅                          |
| AI (questions, summaries, translations)                                                      | —                | Small quota    | ✅ quota         | Larger quota                  | Custom                      |
| SMS reminders                                                                                | —                | Add-on         | Credits included | Credits included              | Custom                      |
| Client self-serve portal                                                                     | n/a              | n/a            | n/a              | ✅                            | ✅                          |
| Consultant audits, branded reports, monthly client reports, cross-client dashboards          | —                | —              | —                | ✅                            | ✅                          |
| White-label                                                                                  | —                | —              | Logo only        | ✅ (domain add-on)            | ✅                          |
| SSO, API, HR integrations                                                                    | —                | —              | —                | Add-on                        | ✅                          |
| Retention                                                                                    | 5 years default  | Default        | Configurable     | Configurable                  | Locked immutability, custom |
| Support                                                                                      | Docs             | Email          | Priority email   | Priority and onboarding call  | SLA, named contact          |

**Add-ons (paid tiers):** SMS packs, AI credits, storage, client bands, premium template packs.

## Tier principles

- **Free must show the full core loop** (create → assign → read → answer → sign → PDF). Limit it by scale (10 workers, 5 templates) and automation, not by crippling the core.
- **Kiosk is the first paywall.** Most competitors handle no-email workers badly.
- **Automation and evidence sit higher.** People pay for time saved and audit risk reduced.
- **Consultancy is a separate axis**, not "more": multi-client, white-label, client reporting.
- **Never hold signed records hostage.** Signed PDFs stay downloadable, read-only, for the full retention period, and a full export is always available. This is a legal necessity and a trust signal. Over-limit accounts lose new assignments, not records.
- **Metered costs are gated.** AI, SMS and email are quota'd per plan. Free-tier email is capped per tenant to protect the shared ACS limit.
- **Annual billing discount** (e.g. two months free).

## Additional revenue ideas

- **Template marketplace:** sell curated packs ("Construction starter pack") with a revenue share to the authoring consultancy.
- **Consultancy reseller model:** consultancies resell inside their retainer, billed wholesale. Most natural route to SMEs. Simon is the design partner.
- **Setup and migration service:** one-off fee to import a client's paper or Word library and staff list.

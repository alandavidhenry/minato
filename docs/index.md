# Minato docs: master index

Read only the file for the area you are changing. Each file is short.

| Working on…                                                                                           | Read                                                                                                           |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Auth, sessions, password reset, email, cron reminders                                                 | [architecture/auth-email-reminders.md](./architecture/auth-email-reminders.md)                                 |
| `src/app` routes, `src/components`, `src/lib` layout                                                  | [architecture/app-structure.md](./architecture/app-structure.md)                                               |
| Design tokens, app shell, nav, DataTable, breadcrumbs, page headers                                   | [architecture/ui-patterns.md](./architecture/ui-patterns.md)                                                   |
| Env vars                                                                                              | [architecture/environment-variables.md](./architecture/environment-variables.md)                               |
| Prisma schema, data stores, nullable JSON, shared pure helpers                                        | [data/schema.md](./data/schema.md)                                                                             |
| Template fields, versions, history, review dates, reviewer approval                                   | [data/templates.md](./data/templates.md)                                                                       |
| Assignments, completions, auto-enrolment, recurring sign-offs                                         | [data/assignments-completions.md](./data/assignments-completions.md)                                           |
| Retention guard, Azure immutability, per-company retention                                            | [data/retention-and-immutability.md](./data/retention-and-immutability.md)                                     |
| GDPR erasure and the open legal questions                                                             | [data/erasure-and-open-decisions.md](./data/erasure-and-open-decisions.md)                                     |
| Test strategy, commands, E2E suite                                                                    | [testing/overview.md](./testing/overview.md)                                                                   |
| What is tested where                                                                                  | [testing/coverage.md](./testing/coverage.md)                                                                   |
| Terraform: first-time setup, routine apply                                                            | [infrastructure/provisioning.md](./infrastructure/provisioning.md)                                             |
| Terraform: Key Vault RBAC, troubleshooting, Postgres swap-over, AI model capacity, turning on sign-up | [infrastructure/operations.md](./infrastructure/operations.md)                                                 |
| CI/CD pipeline, health checks, Gotenberg, reminders workflow (schedule off)                           | [infrastructure/deployment.md](./infrastructure/deployment.md)                                                 |
| Open work, deferred items, known gaps                                                                 | [future-considerations.md](./future-considerations.md)                                                         |
| Product gaps and feature ideas                                                                        | [roadmap/core-gaps.md](./roadmap/core-gaps.md)                                                                 |
| Competitor features and automations                                                                   | [roadmap/market-and-automations.md](./roadmap/market-and-automations.md)                                       |
| SaaS prerequisites, sign-up, plans and limits, pricing (Stripe not built)                             | [roadmap/saas-and-pricing.md](./roadmap/saas-and-pricing.md)                                                   |
| Evotix and EcoOnline review: features, pricing, gaps                                                  | [roadmap/competitor-review.md](./roadmap/competitor-review.md)                                                 |
| Risk assessments: library, editing, completion, AI drafts (status)                                    | [roadmap/plan-small-market.md](./roadmap/plan-small-market.md)                                                 |
| Phased plan, open product questions                                                                   | [roadmap/phases.md](./roadmap/phases.md)                                                                       |
| Company tenancy and the three roles                                                                   | [decisions/016-company-is-the-tenant.md](./decisions/016-company-is-the-tenant.md)                             |
| AI drafts: why library matching comes before fine-tuning                                              | [decisions/017-library-matching-before-fine-tuning.md](./decisions/017-library-matching-before-fine-tuning.md) |
| Why a past decision was made                                                                          | [decisions/README.md](./decisions/README.md) (reference only)                                                  |

Outside `docs/`: [`README.md`](../README.md) (setup and user-facing commands) and [`CLAUDE.md`](../CLAUDE.md) (rules for working in this repo).

## Keeping docs current

After a meaningful change, update only the file it affects:

- Schema, lib or data behaviour → `docs/data/*`
- Routes, UI or architecture → `docs/architecture/*`
- New test area → `docs/testing/coverage.md`
- Infra or pipeline → `docs/infrastructure/*`
- Completed item → remove it from `docs/future-considerations.md`. Add new gaps there too.
- Real architectural "why X over Y" → a new ADR in `docs/decisions/`

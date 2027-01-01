# Architecture Decision Records

Archive of the "why" behind past decisions. Reference only: read one when the area it covers is being changed or re-evaluated. Superseded decisions are marked, not deleted.

| ADR                                                 | Decision                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------ |
| [001](./001-relational-data-postgres.md)            | Relational data in PostgreSQL (activity log later moved here too)        |
| [002](./002-no-separate-customer-user-model.md)     | No separate `CustomerUser` model                                         |
| [003](./003-five-fixed-roles.md)                    | Five fixed roles; tenant scoping deferred (superseded by 016)            |
| [004](./004-electronic-signing-audit-trail.md)      | Electronic signing via audit trail + canvas signature, not third-party   |
| [005](./005-pdf-react-pdf.md)                       | PDF generation with `@react-pdf/renderer`                                |
| [006](./006-document-intelligence-deferred.md)      | Document Intelligence deferred; `formData` designed in                   |
| [007](./007-multi-tenancy-shared-database.md)       | Multi-tenancy: shared database, tenant-scoped rows (superseded by 016)   |
| [008](./008-free-tier-first-infrastructure.md)      | Free-tier-first infrastructure with named upgrade triggers               |
| [009](./009-gotenberg-container.md)                 | Gotenberg as a separate container for Word→PDF                           |
| [010](./010-retain-original-word-file.md)           | Retain the original Word file alongside the PDF                          |
| [011](./011-cheap-llm-question-generation.md)       | Cheap general-purpose LLM for comprehension questions                    |
| [012](./012-supabase-style-ui-tokens.md)            | UI redesign: adopt Supabase Studio's resolved token values               |
| [013](./013-data-retention-immutability.md)         | Data retention & immutability (see data docs)                            |
| [014](./014-better-auth.md)                         | Better Auth instead of NextAuth v4 (credentials in Account, DB sessions) |
| [015](./015-risk-assessment-content-as-json.md)     | Risk-assessment content as JSON on DocumentTemplate                      |
| [016](./016-company-is-the-tenant.md)               | The customer company is the tenant; three roles and ticks                |
| [017](./017-library-matching-before-fine-tuning.md) | Library matching for AI drafts, not fine-tuning                          |

## Adding an ADR

Create `NNN-short-slug.md` with: **Context**, **Decision**, **Why**. Add a row to the table above. Only record a real "why X over Y" decision.

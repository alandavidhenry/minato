# ADR-016 — The customer company is the tenant

Supersedes [ADR-003](./003-five-fixed-roles.md) and [ADR-007](./007-multi-tenancy-shared-database.md).

**Context:** Minato is a SaaS product sold by its two owners to companies. A company's records, files and users must be out of reach of every other company.

**Decision:** One `CustomerCompany` is one tenant, in a shared database. The single `Tenant` row is Minato itself and holds platform-wide defaults.

- Company routes take the company id from the session through `requireCompany()` (`src/lib/access.ts`), never from the request. `route-guards.test.ts` fails if a route has no guard.
- Three roles (`src/types/rbac.ts`): `Platform Admin` (shown as "Owner admin"), `Customer Admin`, `Customer User`.
- What a `Customer User` may do is a list of ticks, `User.companyPermissions` (`src/types/company-permissions.ts`), with Worker, Supervisor and Manager presets.
- Owner admins help a customer by opening its workspace. It is logged, shown in a banner, and never lets them sign.
- A company's files are confined to `CustomerCompany.folderPath`.

**Why:** The company is what pays and whose data must be kept apart, and `customerCompanyId` is already on its records. A second layer of `tenantId` on every table would isolate nothing more. Fixed roles could not express "may write risk assessments but not approve them"; ticks can, without a role for each mix. A shared database is far simpler to run than one per company.

**Consequences:** Isolation depends on application code, not PostgreSQL row-level security, so every new route needs a guard and a company-scoped query. Selling to other H&S consultancies, each with its own library and clients, would need a level above the company.

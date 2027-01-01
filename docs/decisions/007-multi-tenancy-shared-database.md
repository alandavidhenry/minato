# ADR-007 — Multi-tenancy: shared database, tenant-scoped rows (not yet built)

**Status:** superseded by [ADR-016](./016-company-is-the-tenant.md).

**Decision, for when the platform opens to other H&S companies:** add `tenantId` to every table, scope all queries by it, optionally enforced with PostgreSQL row-level security. Not database-per-tenant.

**Why:** Simpler to operate and scales to hundreds of tenants. The schema already has a `Tenant` table and a nullable `tenantId` on `User`, so this is additive later. Retrofitting onto a schema not designed for it is painful.

**Do not build ahead of need.** This records the intended shape, not a signal to start now.

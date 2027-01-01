# ADR-003 — Five fixed roles; tenant scoping deferred

**Status:** superseded by [ADR-016](./016-company-is-the-tenant.md).

**Decision:** `Platform Admin`, `Tenant Admin`, `Tenant Staff`, `Customer Admin`, `Customer User`. Stored as strings on `User.role`, attached to the JWT at sign-in (`src/types/rbac.ts`).

**Deferred:**

- Role assignments must be scoped per tenant once multi-tenancy ([ADR-007](./007-multi-tenancy-shared-database.md)) is built. The JWT will need tenant context alongside the role.
- A `Read-only`/`Auditor` role was considered and not added until a concrete use case appears.

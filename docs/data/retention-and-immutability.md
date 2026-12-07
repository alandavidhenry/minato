# Retention and immutability

## What is built (P22)

- **Setting:** Settings → Data Retention (`GET`/`PATCH /api/admin/settings/data-retention`, `ADMIN_ROLES`). One number, in years.
- **Scope:** per `Tenant` (`completionRetentionYears`, default 5). The app is single-tenant, so this is effectively one period for the whole platform. Changing it per company needs the change in [per-company retention](#per-company-retention) below.
- **Enforcement:** application layer only. `DELETE /api/admin/completions/[id]` returns 403 while a completion is inside the window. Both single and bulk delete use this route. The UI mirrors it with a lock icon and unlock date.
- **Not protected against:** direct blob deletion through the Azure Portal, Storage Explorer or SDK; a future code path calling `deleteBlob()` directly; deleting the `CompletionRecord` row in the database.
- **Key files:** `prisma/schema.prisma`, `src/lib/data-retention.ts`, `src/lib/user-database.ts`, `src/app/api/admin/settings/data-retention/route.ts`, `src/app/api/admin/completions/[id]/route.ts`, `src/app/admin/settings/page.tsx`.

## Azure Blob immutability (not yet built)

The app guard can be bypassed by anyone with storage credentials. Azure immutability policies (WORM) close that gap.

**Two flavours**

- _Container-level (legacy):_ applies to every blob in the container. Wrong fit: the `documents` container also holds templates, which are edited.
- _Version-level (current):_ set per blob with `BlobClient.setImmutabilityPolicy({ expiresOn, policyMode })`. Each completion gets its own expiry. This is the right fit.

**Prerequisites**

- Blob versioning enabled account-wide.
- Immutable storage with versioning must be enabled **at container creation**. It cannot be added later. So a new container (e.g. `completions`) is needed, plus a migration of existing completion blobs.
- An account with such a container cannot use blob point-in-time restore.

**Unlocked vs Locked**

- _Unlocked:_ can be shortened or removed, only via elevated Azure-level access. A break-glass path.
- _Locked:_ can only be extended, by anyone, including key holders. Tamper-proof, but it means no early erasure until expiry. This choice gates [erasure overrides](./erasure-and-open-decisions.md). Make it deliberately.

**App changes once the container exists**

- On completion upload, call `setImmutabilityPolicy({ expiresOn: signedAt + retentionYears, policyMode })`.
- The app guard becomes a friendlier error. Azure rejects deletes with 409 while the policy is active.

**Recommendation:** do this before onboarding paying customers with a live compliance obligation. Scope is bounded.

## Per-company retention

Version-level policies are set per blob, so different periods per company do not need separate containers.

**App change if needed:** add nullable `CustomerCompany.completionRetentionYears Int?`. Resolve company override → tenant default. The 403 guard already has `customerCompanyId` on the completion.

**Needed now?** Not yet. Clients share one UK legal regime. A cross-jurisdiction need arrives with multi-tenancy ([ADR-007](../decisions/007-multi-tenancy-shared-database.md)), which already varies per tenant. Build it only if one consultancy's clients need different periods.

## Container per company?

**Not now.** Draw the isolation boundary at **tenant**, and only once multi-tenancy is built.

- _For:_ stronger blast radius; "delete everything for company X" becomes a container delete.
- _Against:_ 24 files reference `AZURE_STORAGE_CONTAINER_NAME` directly, so it is a real refactor. The real access boundary is the DB ownership check before a SAS token is issued, and that still applies with containers. Consultancy staff need cross-company visibility, which fans out badly across containers.
- Different client companies of one consultancy already share a trust boundary by design.

## How the pieces interact

- The Locked/Unlocked choice gates erasure overrides.
- Per-company retention composes cleanly with immutability, because each blob's `expiresOn` is independent.
- Container-per-company is orthogonal. Defer it.

**Suggested order if built:** settle Locked vs Unlocked with legal input first (the one decision that is hard to undo). Then build version-level immutability with per-company retention together, since they touch the same upload path. Leave container-per-company out until multi-tenancy is underway.

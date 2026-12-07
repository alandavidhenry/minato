# ADR-001 — Relational data in PostgreSQL; Table Storage kept for logs only

> **Superseded in part:** the activity log moved from Table Storage to Postgres (`ActivityLog`). Blob Storage remains the file store.

**Context:** Everything was originally in Azure Table Storage. The templates → assignments → completions model needs many-to-many relations, per-assignment state, per-user scoping, transactional writes (create assignment + log activity atomically) and relational queries.

**Decision:** All relational data moved to Neon PostgreSQL via Prisma. Azure Table Storage kept for one table, `activityLogs` (append-only, time-series, a good fit). Blob Storage remains the file store.

**Why not Table-Storage-only:** the document model is inherently relational. Forcing it into Table Storage's partition/row-key model would mean hand-rolled joins and no transactional guarantees.

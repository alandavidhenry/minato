# ADR-008 — Free-tier-first infrastructure, with named upgrade triggers

**Decision:** Stay on free tiers for every service until paying-customer revenue justifies spend.

| Service                      | Free tier                           | Upgrade trigger                                                                                                                                 |
| ---------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Azure App Service            | F1: 60 CPU min/day, 1 GB RAM        | Custom domain + SSL → B1 (~£10/month)                                                                                                           |
| Azure Blob Storage           | 5 GB (12 months)                    | Cheap beyond free tier; not a real concern                                                                                                      |
| Azure Table Storage          | 5 GB (12 months)                    | Activity logs only                                                                                                                              |
| Neon PostgreSQL              | 0.5 GB, auto-suspend                | Growth → Neon paid (~$19/month) or Azure Flexible Server (~£25–50/month; scaffolded, see [infrastructure ops](../infrastructure/operations.md)) |
| Azure Communication Services | 100 emails/day                      | >100/day → pay-per-email (~£0.00025/email)                                                                                                      |
| Azure Document Intelligence  | 500 pages/month                     | See [ADR-006](./006-document-intelligence-deferred.md)                                                                                          |
| GitHub Actions / GHCR        | 2,000 min/month; free public images | Not expected to bind soon                                                                                                                       |

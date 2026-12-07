# ADR-009 — Gotenberg as its own container for Word→PDF conversion

**Context:** Upload-based documents (P19) need Word→PDF conversion. Bundling LibreOffice into the app's hardened runtime image was rejected: it would bloat that image for a capability only some requests use.

**Decision:** Delegate conversion to [Gotenberg](https://gotenberg.dev) (a stateless HTTP wrapper around LibreOffice) in a separate container, called via `POST {GOTENBERG_URL}/forms/libreoffice/convert` (`src/lib/document-conversion.ts`).

**Networking tradeoff:** The App Service Plan is Free (F1), which has no regional VNet integration, so Gotenberg cannot be network-private without a plan upgrade. Accepted: public endpoint, locked down with Gotenberg's basic auth (Terraform-generated credentials in Key Vault, injected as `GOTENBERG_BASIC_AUTH_USERNAME`/`PASSWORD`). **Revisit with VNet-scoped ingress if the plan moves to B1+.**

**Compute tier (superseded, 2026-07):** Originally Azure Container Instances, which bills a fixed-size container around the clock. Moved to a Container App on the Consumption plan: scales to zero, and has its own free grant separate from the F1 tier's shared 60 CPU-minute/day budget. Ingress is TLS-terminated by the platform.

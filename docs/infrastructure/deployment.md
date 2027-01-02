# Deployment

Docker → GitHub Container Registry (ghcr.io) → Azure App Service.

## Pipeline

CI/CD via GitHub Actions: `main` → dev, release → prod.

1. Lint
2. Security scan
3. **Playwright E2E** (`.github/workflows/playwright.yml`, called from `pr-check.yml`, `dev-deploy.yml` and `prod-deploy.yml`). Spins up Postgres, Azurite and Gotenberg. Migrates and seeds a throwaway DB, builds and starts the app, runs `e2e/`.
4. Docker build and push
5. **`prisma migrate deploy`** against Neon
6. Azure App Service deploy
7. **Smoke test:** `GET /api/health/deep`, 12 retries × 15 s

`DATABASE_URL` must be a GitHub environment secret for both `dev` and `prod`.

**The app deploy and the Terraform apply take turns.** Both jobs share a concurrency group for each environment (`azure-Development`, `azure-Production`). Terraform ignores changes to the app version, but it still sends back the one it read at the start when it updates any other app setting. Without the group, a deploy during an apply is undone. Do not run `terraform apply` by hand during a deploy, as the group does not cover that.

## Health checks

Two routes, deliberately split:

- `GET /api/health` (`src/app/api/health/route.ts`): liveness only, **no DB or storage calls**. App Service pings it about every 60 s, for the app's whole lifetime. A Neon query on each ping would keep compute awake around the clock and burn the free-tier compute quota within days. **Do not add dependency checks to this route.**
- `GET /api/health/deep` (`src/app/api/health/deep/route.ts`): runs `SELECT 1` and a Blob `getProperties`. Used only by the CI smoke test.

## Gotenberg

`infrastructure/modules/gotenberg/`: an Azure Container App (Consumption, scales to zero) running `gotenberg/gotenberg:8`. Used for Word→PDF. Not VNet-isolated, because the F1 plan has no VNet integration. It is locked down with basic auth. See [ADR-009](../decisions/009-gotenberg-container.md).

## Reminders workflow

`.github/workflows/reminders.yml` calls `GET /api/cron/reminders` with the `Production` environment and `CRON_SECRET`. The daily schedule (08:00 UTC) is **commented out**, so the workflow runs only when started by hand (`workflow_dispatch`). Until the schedule is uncommented, nothing sends reminders, and sign-ups that were never finished are not deleted.

The cron route does four jobs: assignment reminders, template review reminders, recurring sign-off renewals and deleting abandoned sign-ups. To turn the schedule on, uncomment the `schedule` block in `reminders.yml`.

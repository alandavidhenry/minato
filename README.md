# Minato

A Health & Safety document management platform built with Next.js 16 App Router, Azure Blob Storage, and Azure Table Storage. Supports file browsing, upload, versioning, sharing, document scanning, and role-based access control.

## How It Works

The platform manages the distribution, acknowledgement, and sign-off of Health & Safety documents. It ensures the right people receive the right documents, confirms they have read and understood them, and provides a full audit trail.

```mermaid
flowchart TD
    A([Client Administrator]) -->|Uploads document| B[Document indexed\nRef · Name · Date · Version]
    B --> C[Administrator adds\n2–3 comprehension questions]
    C --> D[Document assigned to staff\nby job role or individual]
    D --> E{Does employee\nhave email?}
    E -->|Yes| F[Notification sent\nto employee]
    E -->|No| G[Reminder sent to\nline manager instead]
    F --> H[Employee reads document\nand answers questions]
    G --> H
    H -->|Correct answers| I[Employee digitally\nsigns off document]
    H -->|Incorrect answers| H
    I --> J[Sign-offs collated]
    J --> K[Report: completed vs overdue\nReminder notifications sent to overdue]
    B2[Updated document uploaded] -->|New version| B
    K -.->|Document revised| B2
```

### Workflow Steps

**1 — Upload a Document**

The Client Administrator uploads a document (e.g. a Policy Document) in the required format. The system automatically indexes it with a document reference number, name, issue date, and version number.

**2 — Add Comprehension Questions**

The Client Administrator sets 2–3 questions about the document content. Users must answer these correctly before they can sign off, confirming they have read and understood the document.

**3 — Assign to Relevant Staff**

The Client Administrator assigns the document to the relevant employees. Assignment can be based on job role, so that (for example) only Engineers receive engineering-specific documents, avoiding manual selection each time.

**4 — Distribution**

The document is distributed to assigned users. Employees with an email address receive a notification and complete the sign-off via their email login. Employees without an email address can sign off using a name-entry option instead, and reminders are sent to their line manager rather than directly to them.

**5 — Read, Answer, and Sign**

The user reads the document, answers the comprehension questions correctly, and digitally signs it off.

**6 — Tracking and Reporting**

The platform collates all sign-offs and produces a report showing who has completed the sign-off and who is overdue. Automated reminder notifications can be configured to chase outstanding sign-offs.

**7 — Document Updates**

When a document is revised, the Client Administrator uploads the new version. The system repeats from step 1, adding the new version to the index while retaining all previous version records.

### Administrator Responsibilities

The Client Administrator is responsible for:

- Uploading and managing documents
- Maintaining the employee list (name, email if applicable, job role)
- Assigning documents to the correct job roles or individuals
- Configuring reminder notifications

## Tech Stack

- **Framework:** Next.js 16 (App Router, standalone Docker output)
- **Auth:** Better Auth (email and password, Prisma adapter; see [ADR-014](docs/decisions/014-better-auth.md))
- **Storage:** Azure Blob Storage (files) + Azure Table Storage (activity logs)
- **Database:** Neon PostgreSQL (all relational data: users, templates, assignments, completions) via Prisma ORM
- **Email:** Azure Communication Services — managed sending domain, no custom domain required
- **Styling:** Tailwind CSS v4 (CSS-first OKLCH token layer), Radix UI, `cmdk` command palette — dark theme by default, light available via the toggle
- **Infrastructure:** Terraform on Azure App Service, deployed via Docker

## Environment Variables

Local values go in `.env.local` (copy `.env.example`). Deployed values are not set by hand: Terraform writes them to the App Service, with secrets pulled from Key Vault. Full provisioning steps are in [`docs/infrastructure/provisioning.md`](docs/infrastructure/provisioning.md).

| Variable                                                          | Purpose                                                                                 | Local dev                                                | Deployed                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------- |
| `DATABASE_URL`                                                    | PostgreSQL connection string                                                            | Required (`docker:up` Postgres)                          | Key Vault (Neon)                    |
| `BETTER_AUTH_SECRET`                                              | Signs Better Auth sessions. Changing it signs everyone out.                             | Required. Generate with `openssl rand -base64 32`        | Key Vault (`nextauth_secret`)       |
| `BETTER_AUTH_URL`                                                 | Public base URL of the app. Used in email links and by the reminders cron call.         | Required (`http://localhost:3000`)                       | Terraform (App Service URL)         |
| `DEFAULT_ADMIN_EMAIL`                                             | Email that `scripts/seed-admin.js` makes a tenant admin                                 | Required for seeding                                     | Terraform `default_admin_email`     |
| `AZURE_STORAGE_CONNECTION_STRING`                                 | Blob Storage connection string                                                          | Required (Azurite's well-known string in `.env.example`) | Key Vault                           |
| `AZURE_STORAGE_CONTAINER_NAME`                                    | Blob container for documents                                                            | Required (`documents`)                                   | Terraform `storage_container`       |
| `AZURE_STORAGE_PROXY_HOST`                                        | Blob host used by the document proxy routes                                             | Required (`127.0.0.1:10000`)                             | Terraform `extra_app_settings`      |
| `USE_AZURITE`                                                     | `true` points Blob Storage at Azurite                                                   | `true`                                                   | Not set                             |
| `GOTENBERG_URL`                                                   | Word→PDF conversion service                                                             | Required (`http://localhost:3001`)                       | Terraform (Gotenberg Container App) |
| `GOTENBERG_BASIC_AUTH_USERNAME` / `GOTENBERG_BASIC_AUTH_PASSWORD` | Basic auth for Gotenberg                                                                | Not set                                                  | Key Vault                           |
| `AZURE_COMMUNICATION_CONNECTION_STRING`                           | Azure Communication Services email (password reset, notifications)                      | Optional                                                 | Key Vault                           |
| `ACS_SENDER_ADDRESS`                                              | Sender address, `DoNotReply@<uuid>.azurecomm.net`                                       | Optional                                                 | Terraform                           |
| `CRON_SECRET`                                                     | Bearer token for `GET /api/cron/reminders`. Must match the GitHub `CRON_SECRET` secret. | Optional (only to call the cron route)                   | Key Vault                           |
| `AI_FOUNDRY_ENDPOINT` / `AI_FOUNDRY_KEY`                          | Azure AI Foundry, used for comprehension-question suggestions                           | Optional                                                 | Key Vault                           |
| `AI_FOUNDRY_DEPLOYMENT_NAME`                                      | Model deployment name for question generation                                           | Optional                                                 | Terraform                           |
| `AI_FOUNDRY_API_VERSION`                                          | Optional API version override (default `2024-10-21`)                                    | Optional                                                 | Not set                             |
| `PORT`                                                            | Port the server listens on                                                              | Optional                                                 | `8080` (set in `Dockerfile`)        |
| `NODE_ENV`                                                        | Standard Node flag                                                                      | Set by Next.js                                           | `production` (set in `Dockerfile`)  |
| `AUTH_RATE_LIMIT`                                                 | Set to `off` to disable Better Auth rate limiting. Only the Playwright job sets it.     | Never set                                                | Never set                           |

Test and seed variables (not used by the running app):

| Variable                                                                         | Purpose                                                                                       |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `SEED_PASSWORD`                                                                  | Password for seeded company users (`npm run db:seed`). Defaults to `Password123!` (dev only). |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD`                                         | Tenant admin used by the Playwright suite                                                     |
| `E2E_REVIEWER_EMAIL` / `E2E_REVIEWER_PASSWORD`                                   | Second tenant admin who approves template changes in the E2E suite                            |
| `E2E_CUSTOMER_ADMIN_EMAIL` / `E2E_CUSTOMER_USER_EMAIL` / `E2E_CUSTOMER_PASSWORD` | Customer Admin and User accounts. Default to the seed values.                                 |
| `PLAYWRIGHT_BASE_URL`                                                            | Overrides the URL Playwright tests (default `http://localhost:$PORT`)                         |

## Local Development

### Prerequisites

- Node.js 22+
- Docker (for Postgres, Azurite and Gotenberg — see below)

Postgres, Azurite (Azure Storage emulator) and Gotenberg (Word→PDF conversion) run locally via `docker-compose.yml`:

```bash
npm run docker:up     # starts postgres, azurite and gotenberg, waits until healthy
npm run docker:down   # stops them
npm run docker:logs   # tails logs from all three
```

This replaces running Neon in the cloud for local dev — no external dependency needed, and it sidesteps Neon's free-tier compute-hour quota. Data persists in Docker volumes across restarts (`docker compose down -v` to wipe them).

If you'd rather run these individually instead of via Docker Compose (e.g. the VS Code Azurite extension), see the connection details in `.env.example`.

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` (copy `.env.example` — its defaults already match the Docker Compose stack):

   ```bash
   cp .env.example .env.local
   ```

   Then set `BETTER_AUTH_SECRET` (generate one with `openssl rand -base64 32`) and `DEFAULT_ADMIN_EMAIL`. Add `AZURE_COMMUNICATION_CONNECTION_STRING`/`ACS_SENDER_ADDRESS` only if you need to test email. The [environment variables](#environment-variables) table says what each value does. Never commit `.env.local`.

3. Start the backing services:

   ```bash
   npm run docker:up
   ```

4. Apply the database schema (run once, and again after schema changes):

   ```bash
   npx prisma migrate deploy
   ```

5. Create the blob container (once per fresh Azurite volume — real Azure Storage containers are provisioned by Terraform instead):

   ```bash
   node scripts/create-storage-container.js
   ```

6. Seed the initial admin user (uses `DEFAULT_ADMIN_EMAIL` from `.env.local`; safe to re-run — skips if that email already exists):

   ```bash
   node scripts/seed-admin.js <password> "Display Name"
   ```

7. Seed sample companies/templates/assignments (optional, but you'll otherwise sign in to an empty app). Not idempotent — re-running against a non-empty DB creates duplicates, so only run once per fresh volume:

   ```bash
   npm run db:seed
   ```

   Creates 5 companies, 15 users (password `Password123!`), 20 document templates, and a mix of overdue/upcoming/completed assignments so the app looks in-use.

8. Run the dev server:
   ```bash
   npm run dev
   ```

> If you also run Azurite outside Docker (VS Code extension, global npm install, etc.), stop it first — it binds the same ports and will silently shadow the Docker container on `127.0.0.1`.

### Available Commands

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run lint         # Run ESLint
npm run format       # Format with Prettier
npm run checks       # Lint + format check + TypeScript + tests (full quality gate)
npm test             # Run all tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage report
npm run test:e2e     # Run Playwright end-to-end tests
npm run test:e2e:ui  # Run Playwright tests in UI mode
npm run docker:up    # Start local Postgres, Azurite and Gotenberg
npm run docker:down  # Stop them
npm run docker:logs  # Tail their logs
```

## Testing

Tests are written with [Vitest](https://vitest.dev/) and live alongside the code they test.

### Structure

| Location                 | Type        | What's covered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/pdf/__tests__/` | Unit        | `completion-pdf` (`generateCompletionPDF` renders a buffer covering every field type, including `file` and `section`, and embeds a signature image when `signatureDataUrl` is provided)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `src/lib/__tests__/`     | Unit        | Includes `document-text-extraction` (`extractTextFromPdfBuffer` — mocked `pdfjs-dist` legacy build, page/character caps, parse-failure error), `comprehension-question-source` (`getTemplateSourceText` — form vs upload branch, missing-blob-path and too-short-extracted-text errors), `comprehension-question-generation` (`generateComprehensionQuestions` — mocked `fetch` against the Azure AI Foundry chat-completions endpoint, invalid-answer filtering, all-invalid and non-ok-response error paths)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `src/app/api/__tests__/` | Integration | `health` (liveness) and `health/deep` (DB + Blob Storage dependency checks), admin user CRUD (including `jobRole`, `lineManagerId`, `employeeNumber`, `dateOfBirth`, and `customerCompanyName` resolution), user registration (`/api/auth/register`, including auto-enrolment on creation), `forgot-password`, `reset-password`, document routes (`upload`, `download`, `delete`, `move`, `rename`, `share`, `versions`), admin companies/templates (including comprehension questions, required `changeReason` on publish, and upload-based template fields on create/publish-version)/version-history (combined current + past versions, resolved author names)/assignments (including `dueDate`, `targetJobRoles`, `autoEnroll`, assignment notification emails, and no-email line manager routing)/completions (including status summary with outstanding users and overdue; the company completions list groups one row per template, dropping superseded versions and merging same-version assignments into aggregated counts; `GET /api/admin/companies/[id]/completions/[templateId]` returns the merged detail view)/outstanding completions (admin-only)/company-created templates (read-only, admin-only), admin activity logs, admin dashboard stats + compliance KPIs, admin/customer-admin template document upload (`upload-document` routes — auth, size limit, unsupported-type 400, conversion-failure 500, success), admin template document view (`GET /api/admin/templates/[id]/document` — auth, template-not-found 404, non-upload-template 404, success SAS URL, 500 on SAS failure), admin and customer-admin generated comprehension questions (`POST /api/admin/templates/[id]/generate-questions` and `POST /api/customer/admin/templates/[id]/generate-questions` — auth, 404, ownership-checked 404 on the customer-admin route, 400 on source-text failure, 500 on generation failure, success), customer assignments (including `jobRole` filtering, required-field validation for number/select/file/section form field types, the upload-based document SAS view route, the fill-and-return submission upload route + its enforcement on `/complete`, and required `signatureDataUrl` validation on `/complete` with pass-through to PDF generation)/completions (including comprehension answer validation and PDF download), customer admin completions, customer admin self-serve templates (`GET`/`POST`/`PATCH`/`DELETE` scoped to `ownerCompanyId`, ownership-checked 404s, `publish-version`, upload-based template fields), customer admin assignments (company-wide assignment creation restricted to that company's own templates) and users (job-role lookup for the assign dialog), profile self-service (including `jobRole`-change auto-enrolment), cron reminders (including `lastReminderSentAt` update and recurring-sign-off renewals), template review dates (`review-dates.ts`, `template-reviews.ts`, `POST /api/admin/templates/[id]/review`, review-date reset on create/publish, 30/7/0-day owner reminders in the cron, dashboard `templatesDueForReview` KPI, review date on the PDF), recurring sign-offs (`recurrenceMonths` on assignment creation, `validUntil` on completions, `renewExpiringCompletions` cycle renewal, Expiring soon/Expired status), kiosk sign-off (`GET` worker list including each worker's `verificationType`, `POST` completion with worker validation, comprehension check, required `signatureDataUrl` validation, and P8 identity-confirmation/`signerIp`+`signerUserAgent` capture), customer sign-off password re-entry (`POST /api/customer/assignments/[id]/complete` requiring a correct `currentPassword` before recording, verified via `verifyPasswordById`), file-field uploads (`upload-file` routes for both the authenticated and kiosk completion flows — auth, field-type validation, 10MB size limit, success), admin dashboard `completedThisWeek` KPI (Monday-start week, unit-tested directly against mocked Prisma), admin all-assignments and completions-history drill-down routes (`GET /api/admin/assignments`, `GET /api/admin/completions/history`), document template `category` field (create/update/publish-version passthrough, both admin and customer-admin routes), data retention policy (`getAdminTenantId`/`getCompletionRetentionYears`/`updateCompletionRetentionYears`, `isWithinRetentionPeriod`/`getRetentionEndDate` pure date logic, `GET`/`PATCH /api/admin/settings/data-retention`, and the retention guard on `DELETE /api/admin/completions/[id]` — 403 while a signed completion is within the configurable retention window, 500 when the tenant can't be resolved) |

Unit tests mock the Prisma client and Azure SDKs directly and test `src/lib/` functions in isolation. Integration tests call API route handlers end-to-end, mocking only external services (Prisma client, Azure SDKs, email client, Better Auth session) — the full path through route handler → lib function → mocked infrastructure is exercised.

**Test discipline:** Update tests whenever code changes. Add new tests whenever new code is added. Run `npm run checks` before every commit.

### Running tests

```bash
npm test                  # Run all tests once
npm run test:watch        # Re-run on file changes
npm run test:coverage     # Generate coverage report (output in coverage/)
```

All tests run in CI on every PR and release — no Azure credentials or running services are needed.

### End-to-end tests (Playwright)

`e2e/` covers the core user journeys against a real running app — sign-in (valid/invalid credentials, unauthenticated redirects), the Admin portal (dashboard KPIs, sidebar navigation, company list), template creation and version publishing, assignment creation, the full customer sign-off flow (form fields, comprehension question, declaration, signature, password re-entry), Customer/Customer Admin landing pages, and the public kiosk sign-off page. Unlike the Vitest suite, these need `npm run docker:up` (Postgres, Azurite, Gotenberg), a migrated + seeded database, and the app running.

```bash
npm run docker:up
npx prisma migrate deploy
node scripts/create-storage-container.js
node scripts/seed-admin.js <password> "Your Name"   # tenant admin — see .env.local's DEFAULT_ADMIN_EMAIL
npm run db:seed                                     # sample companies/templates/assignments
npm run dev                                         # or: npm run build && npm run start

E2E_ADMIN_EMAIL=<your_admin_email> E2E_ADMIN_PASSWORD=<password> npm run test:e2e
```

The suite also needs a second Tenant Admin to approve template changes, because nobody can approve their own request. Set `E2E_REVIEWER_EMAIL` and `E2E_REVIEWER_PASSWORD` when you run `node scripts/seed-admin.js`; that account is created with template-review rights. The production reset workflow doesn't set them, so no reviewer is created there.

The Customer Admin/User accounts (`E2E_CUSTOMER_ADMIN_EMAIL`/`E2E_CUSTOMER_USER_EMAIL`/`E2E_CUSTOMER_PASSWORD`) default to `prisma/seed.ts`'s deterministic seed values, so they only need overriding if you seeded with a custom `SEED_PASSWORD`. See `e2e/credentials.ts` for the full list of env vars.

In CI (`.github/workflows/playwright.yml`), Postgres and Gotenberg run as service containers, Azurite is started directly (so `--skipApiVersionCheck` can be passed), and the app is built and started before Playwright runs against it. There is no `.env.local` in CI. Its secrets come from GitHub, listed in [GitHub Actions secrets and variables](#github-actions-secrets-and-variables), and `playwright.yml` sets `AUTH_RATE_LIMIT=off`.

## Email (Password Reset)

Transactional email is handled by [Azure Communication Services (Email)](https://azure.microsoft.com/en-us/products/communication-services). An Azure-managed sending domain (`DoNotReply@<uuid>.azurecomm.net`) is provisioned automatically by Terraform — no custom domain ownership or DNS setup required. Free tier: 100 emails/day.

The ACS resources are defined in `infrastructure/modules/communication_service/`. Running `terraform apply` provisions everything and injects the connection string and sender address into the App Service via Key Vault.

## CI/CD

| Trigger                        | Workflow          | What happens                                                                           |
| ------------------------------ | ----------------- | -------------------------------------------------------------------------------------- |
| PR opened/updated → `main`     | `pr-check.yml`    | Lint, security scan, Playwright E2E, Docker build (no push)                            |
| Merge to `main`                | `dev-deploy.yml`  | Lint, security scan, Playwright E2E, build+push, DB migrate, deploy to dev, smoke test |
| Release published in GitHub UI | `prod-deploy.yml` | Lint, Playwright E2E, build+push, DB migrate, deploy to prod, smoke test               |

`playwright.yml` (called by all three) spins up Postgres/Azurite/Gotenberg, migrates and seeds a throwaway database, builds and starts the app, and runs the `e2e/` suite against it.

The smoke test polls `GET /api/health/deep` (up to 12 × 15 s = 3 min) and fails the deployment if the app does not return `{ "status": "ok" }`. That route checks both the PostgreSQL database and Azure Blob Storage. `GET /api/health` (the path Azure App Service's built-in health monitor pings continuously) is a plain liveness check with no dependency calls — it stays cheap on purpose so it doesn't keep the Neon compute endpoint awake around the clock and defeat autosuspend.

To release to production: go to **GitHub → Releases → Draft a new release**, choose a tag (e.g. `v1.2.3`), and publish. The prod deploy triggers automatically.

## GitHub Actions Secrets and Variables

Set these under **Settings → Secrets and variables → Actions**. Values marked _environment_ go in the `Development` and `Production` GitHub environments, so each environment holds its own value.

**Secrets**

| Name                                                    | Scope                      | Used by                                                                                                    | Notes                                                                                                                             |
| ------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `ARM_CLIENT_ID`, `ARM_TENANT_ID`, `ARM_SUBSCRIPTION_ID` | _environment_              | Terraform workflows (`TF-*.yml`), `dev-deploy.yml`, `prod-deploy.yml`, `azure-deploy.yml`                  | Azure OIDC login for the CI/CD service principal (federated credentials, see [provisioning](docs/infrastructure/provisioning.md)) |
| `DATABASE_URL`                                          | _environment_              | Migrations and resets (`dev-deploy`, `prod-deploy`, `azure-deploy`, `reset-dev-db`), `TF_VAR_database_url` | Neon connection string for that environment                                                                                       |
| `GHCR_PAT`                                              | _environment_              | Terraform workflows, `TF_VAR_github_token`                                                                 | Lets App Service pull the image from `ghcr.io`                                                                                    |
| `CRON_SECRET`                                           | _environment_ (Production) | `reminders.yml`                                                                                            | Must equal the `cron_secret` Terraform output for that environment (`terraform output -raw cron_secret`)                          |
| `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`                 | Repository                 | `docker-build.yml`                                                                                         | Docker Hub login used by the image build                                                                                          |
| `BETTER_AUTH_SECRET`                                    | Repository                 | `playwright.yml`                                                                                           | Throwaway CI database only. The deployed value is in Key Vault.                                                                   |
| `CRON_SECRET`                                           | Repository                 | `playwright.yml`                                                                                           | Used only by the throwaway E2E database, so it can differ from the Production value.                                              |
| `E2E_ADMIN_PASSWORD`                                    | Repository                 | `playwright.yml`                                                                                           | Password for the seeded E2E tenant admin                                                                                          |
| `E2E_REVIEWER_PASSWORD`                                 | Repository                 | `playwright.yml`                                                                                           | Password for the seeded E2E template reviewer                                                                                     |

**Variables**

| Name                   | Scope         | Used by            | Notes                                                                     |
| ---------------------- | ------------- | ------------------ | ------------------------------------------------------------------------- |
| `BETTER_AUTH_URL`      | _environment_ | `reminders.yml`    | Base URL of the app. The reminders job calls `/api/cron/reminders` on it. |
| `AZURE_APP_NAME`       | _environment_ | `azure-deploy.yml` | App Service name (`terraform output app_service_name`)                    |
| `AZURE_RESOURCE_GROUP` | _environment_ | `azure-deploy.yml` | Resource group name (`terraform output resource_group_name`)              |

`playwright.yml` is a reusable workflow. It can only read the four repository secrets above if its callers pass them, so `pr-check.yml`, `dev-deploy.yml` and `prod-deploy.yml` must call it with `secrets: inherit`.

**Not in GitHub:** App Service settings such as `BETTER_AUTH_SECRET`, `CRON_SECRET`, `DATABASE_URL`, the storage and ACS connection strings, Gotenberg credentials and the AI Foundry key are read from Key Vault by Terraform. Keep Terraform inputs (`infrastructure/env/<env>/secrets.auto.tfvars`, from `secrets.auto.tfvars.example`) out of git.

## Infrastructure

Azure resources are defined with Terraform in `infrastructure/`. See [`docs/infrastructure/provisioning.md`](docs/infrastructure/provisioning.md) for provisioning steps.

**Terraform version:** 1.15+ required.

Modules:

- `resource_group` — Azure resource group
- `storage` — Blob Storage account and containers
- `key_vault` — Key Vault for secrets
- `app_service` — App Service plan and web app (Docker)
- `document_intelligence` — Azure AI Document Intelligence
- `communication_service` — Azure Communication Services for email
- `gotenberg` — Azure Container App (Consumption plan) running Gotenberg, converts uploaded Word documents to PDF; locked down with basic auth rather than VNet-isolated, since the App Service Plan is on the Free (F1) SKU (see [ADR-009](docs/decisions/009-gotenberg-container.md) for the tradeoff)

Environments are configured in `infrastructure/env/Development/` and `infrastructure/env/Production/`.

### Terraform State Backend

Remote state is stored in Azure Blob Storage and accessed using Azure AD authentication (`ARM_USE_AZUREAD=true`) — no storage account keys are used. The CI/CD workflows set this via environment variable; no extra backend config is needed.

### Bootstrap (first-time setup)

Before running the main Terraform environments, provision the state storage account and grant the CI/CD service principal access:

```bash
cd infrastructure/bootstrap/Development   # or Production
terraform init
terraform apply \
  -var="subscription_id=<SUB_ID>" \
  -var="cicd_sp_object_id=<SP_OBJECT_ID>"
```

This creates the resource group, storage account, container, and assigns `Storage Blob Data Contributor` to the SP. Without this role assignment the backend init will fail with a 403 `AuthorizationPermissionMismatch`.

**If the role assignment was created manually** (e.g. via CLI before the bootstrap was updated), import it into state so Terraform tracks it:

```bash
# 1. Find the role assignment resource ID
az role assignment list \
  --scope "/subscriptions/<SUB_ID>/resourceGroups/rg-terraform-state-dev-uks/providers/Microsoft.Storage/storageAccounts/tfstateminatodevuks" \
  --role "Storage Blob Data Contributor" \
  --query "[].id" -o tsv

# 2. Import it
terraform import \
  -var="subscription_id=<SUB_ID>" \
  -var="cicd_sp_object_id=<SP_OBJECT_ID>" \
  azurerm_role_assignment.cicd_sp_state_blob \
  "<role_assignment_resource_id>"
```

## Deployment

Docker images are built and pushed to GitHub Container Registry (`ghcr.io`) by GitHub Actions, then pulled by Azure App Service.

- Dev image tag: `dev-latest`
- Prod image tags: `latest`, `v<version>`, and the commit SHA

# Environment variables

The canonical reference for every variable the app and its tooling read. The README links here.

- **Local:** copy `.env.example` to `.env.local`. Values match the `docker-compose.yml` stack.
- **Deployed:** Terraform writes App Service settings. Secrets are Key Vault references (`@Microsoft.KeyVault(...)`), not plain values.
- **GitHub Actions:** secrets and variables are set by hand per environment. See [provisioning](../infrastructure/provisioning.md).

## App and auth

| Variable              | Purpose                                                                                                                  | Local                               | Deployed                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- | -------------------------------------------- |
| `BETTER_AUTH_SECRET`  | Signs Better Auth sessions. Changing it signs everyone out.                                                              | Required. `openssl rand -base64 32` | Key Vault (`nextauth_secret`)                |
| `BETTER_AUTH_URL`     | Public base URL. Used in email links and by the reminders cron call.                                                     | Required (`http://localhost:3000`)  | Terraform (App Service URL)                  |
| `DEFAULT_ADMIN_EMAIL` | Email that `scripts/seed-admin.js` makes an owner admin.                                                                 | Required for seeding                | Terraform `default_admin_email`              |
| `PORT`                | Port the server listens on.                                                                                              | Optional                            | `8080` (`Dockerfile`)                        |
| `NODE_ENV`            | Standard Node flag.                                                                                                      | Set by Next.js                      | `production` (`Dockerfile`)                  |
| `SIGNUP_ENABLED`      | `true` lets anyone create a trial company at `/auth/signup`. Keep it off until the terms and privacy pages are reviewed. | Optional                            | Terraform `signup_enabled` (default `false`) |
| `AUTH_RATE_LIMIT`     | `off` disables Better Auth rate limiting. Only the Playwright job sets it.                                               | Never set                           | Never set                                    |

## Database

| Variable       | Purpose                                | Local                                                         | Deployed         |
| -------------- | -------------------------------------- | ------------------------------------------------------------- | ---------------- |
| `DATABASE_URL` | PostgreSQL connection string (Prisma). | Required (`postgresql://minato:minato@localhost:5432/minato`) | Key Vault (Neon) |

## Storage

| Variable                          | Purpose                                      | Local                                                    | Deployed                       |
| --------------------------------- | -------------------------------------------- | -------------------------------------------------------- | ------------------------------ |
| `AZURE_STORAGE_CONNECTION_STRING` | Blob Storage connection string.              | Required (Azurite's well-known string in `.env.example`) | Key Vault                      |
| `AZURE_STORAGE_CONTAINER_NAME`    | Blob container for documents.                | Required (`documents`)                                   | Terraform `storage_container`  |
| `AZURE_STORAGE_PROXY_HOST`        | Blob host used by the document proxy routes. | Set (`127.0.0.1:10000`)                                  | Terraform `extra_app_settings` |
| `USE_AZURITE`                     | `true` points Blob Storage at Azurite.       | `true`                                                   | Not set                        |

## Email

| Variable                                | Purpose                                                             | Local    | Deployed                         |
| --------------------------------------- | ------------------------------------------------------------------- | -------- | -------------------------------- |
| `AZURE_COMMUNICATION_CONNECTION_STRING` | Azure Communication Services email (password reset, notifications). | Optional | Key Vault                        |
| `ACS_SENDER_ADDRESS`                    | Sender, `DoNotReply@<uuid>.azurecomm.net`.                          | Optional | Terraform (`acs_sender_address`) |

## Document conversion

| Variable                        | Purpose                      | Local                              | Deployed                            |
| ------------------------------- | ---------------------------- | ---------------------------------- | ----------------------------------- |
| `GOTENBERG_URL`                 | Word→PDF conversion service. | Required (`http://localhost:3001`) | Terraform (Gotenberg Container App) |
| `GOTENBERG_BASIC_AUTH_USERNAME` | Basic auth for Gotenberg.    | Not set                            | Key Vault                           |
| `GOTENBERG_BASIC_AUTH_PASSWORD` | Basic auth for Gotenberg.    | Not set                            | Key Vault                           |

## AI (risk assessment drafts and question suggestions)

| Variable                        | Purpose                                                                                      | Local    | Deployed                                       |
| ------------------------------- | -------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------- |
| `AI_FOUNDRY_ENDPOINT`           | Azure AI Foundry endpoint.                                                                   | Optional | Key Vault                                      |
| `AI_FOUNDRY_KEY`                | Azure AI Foundry key.                                                                        | Optional | Key Vault                                      |
| `AI_FOUNDRY_DEPLOYMENT_NAME`    | Model deployment used for question generation.                                               | Optional | Terraform                                      |
| `AI_FOUNDRY_RA_DEPLOYMENT_NAME` | Model deployment used to draft risk assessments. Falls back to `AI_FOUNDRY_DEPLOYMENT_NAME`. | Optional | Terraform (`ai_foundry.risk_assessment_model`) |
| `AI_FOUNDRY_API_VERSION`        | API version override.                                                                        | Optional | Not set (default `2024-10-21`)                 |

Without an endpoint, key and deployment, "Draft with AI" shows as not set up and the rest of the app works.

One draft can use about 20,000 tokens. The question deployment has a capacity of 1 (about 1,000 tokens a minute), so Azure refuses drafts on it. Set `risk_assessment_model`, or raise `model_capacity`, before using drafts.

## Cron

| Variable      | Purpose                                                                                                                | Local                             | Deployed                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------- |
| `CRON_SECRET` | Bearer token for `GET /api/cron/reminders`. Must equal the `CRON_SECRET` GitHub secret for the Production environment. | Optional (only to call the route) | Key Vault (`cron_secret`) |

## Tests and seeding

Not read by the running app.

| Variable                                                                       | Purpose                                                                                         |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `SEED_PASSWORD`                                                                | Password for seeded company users (`npm run db:seed`). Falls back to `Password123!` (dev only). |
| `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`                                        | Owner admin used by the Playwright suite.                                                       |
| `E2E_REVIEWER_EMAIL`, `E2E_REVIEWER_PASSWORD`                                  | Second owner admin who approves template changes in the E2E suite.                              |
| `E2E_CUSTOMER_ADMIN_EMAIL`, `E2E_CUSTOMER_USER_EMAIL`, `E2E_CUSTOMER_PASSWORD` | Customer Admin and User accounts. Default to the seed values.                                   |
| `PLAYWRIGHT_BASE_URL`                                                          | Overrides the URL Playwright tests. Default `http://localhost:$PORT`.                           |

## Set by Terraform but not read by the app

- `DOCUMENT_INTELLIGENCE_ENDPOINT`, `DOCUMENT_INTELLIGENCE_KEY`: App Service settings from the `document_intelligence` module. No code reads them yet.

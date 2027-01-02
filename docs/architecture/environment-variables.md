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

| Variable                            | Purpose                                                                                      | Local    | Deployed                                |
| ----------------------------------- | -------------------------------------------------------------------------------------------- | -------- | --------------------------------------- |
| `OLLAMA_MODEL`                      | Local Ollama model, such as `qwen2.5:7b`. When set, it is used instead of Foundry.           | Optional | Never set                               |
| `OLLAMA_URL`                        | Address of Ollama. Default `http://127.0.0.1:11434`.                                         | Optional | Never set                               |
| `AI_FOUNDRY_ENDPOINT`               | Azure AI Foundry endpoint.                                                                   | Optional | Key Vault                               |
| `AI_FOUNDRY_KEY`                    | Azure AI Foundry key.                                                                        | Optional | Key Vault                               |
| `AI_FOUNDRY_DEPLOYMENT_NAME`        | Model deployment used for question generation.                                               | Optional | Terraform (`ai_foundry.question_model`) |
| `AI_FOUNDRY_RA_DEPLOYMENT_NAME`     | Model deployment used to draft risk assessments. Falls back to `AI_FOUNDRY_DEPLOYMENT_NAME`. | Optional | Terraform (`ai_foundry.draft_model`)    |
| `AI_FOUNDRY_REVIEW_DEPLOYMENT_NAME` | Model deployment that checks each draft. Falls back to the drafting one.                     | Optional | Terraform (`ai_foundry.review_model`)   |
| `AI_FOUNDRY_TEST_MODELS`            | Models owner admins can run on the AI test page, separated by commas.                        | Optional | Terraform (`ai_foundry.models`)         |

Without `OLLAMA_MODEL`, or a Foundry endpoint, key and deployment, "Draft with AI" shows as not set up and the rest of the app works.

**Model deployments.** Any deployment name works for the three settings above. One that starts with `claude-` is called through Anthropic's API, so keep that prefix for Claude models and for no others. For `AI_FOUNDRY_TEST_MODELS`, name each deployment exactly as its id in `src/lib/ai-models.ts`, such as `gpt-6.1-terra`.

**Local AI.** Run `ollama pull qwen2.5:7b`, set `OLLAMA_MODEL=qwen2.5:7b` in `.env.local`, and restart the dev server. A draft and its check take about two minutes on an 8 GB graphics card. Each is allowed up to 280 seconds. `src/lib/ai-ollama.ts` sets a 16,384-token context, because Ollama's default silently cuts long prompts. If the app runs in a container, set `OLLAMA_URL=http://host.docker.internal:11434`.

On Foundry, drafting is allowed 120 seconds and checking 90, because App Service drops a request after about 230. One draft and its check can use about 30,000 tokens. Until `draft_model` is set, the question model drafts too. Set it before offering drafts to customers (see [Foundry models](../infrastructure/provisioning.md#foundry-models)).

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

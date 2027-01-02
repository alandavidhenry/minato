# Infrastructure: provisioning

Terraform lives in `infrastructure/`. Modules are reusable and environments are per folder.

```
infrastructure/
├── bootstrap/                 # one-time state backend (local state, manual)
├── env/Development/           # dev environment
├── env/Production/            # prod environment
└── modules/
    ├── resource_group/  key_vault/  storage/  app_service/
    ├── document_intelligence/  communication_service/  gotenberg/
    ├── ai_foundry/            # comprehension questions and risk-assessment drafts
    ├── postgres_flexible_server/  # scaffolded, NOT wired in
    └── minato/                # composition module
```

## First-time setup (new Azure account)

**Prerequisites:** Terraform ≥ 1.16; Azure CLI logged in to the target account; GitHub PAT with `read:packages` (GHCR pulls); Neon connection string.

**Azure CLI login** (if the browser dialog picks the wrong account):

```powershell
az login --tenant <TENANT_ID> --use-device-code
```

Tenant ID is in Azure Portal → Entra ID → Overview.

**Register the Communication provider** once per subscription. Terraform fails for ACS without it. Wait for `"Registered"`:

```powershell
az provider register --namespace Microsoft.Communication
az provider show --namespace Microsoft.Communication --query registrationState
```

**1. Bootstrap state backend**, once per environment, run manually (not in CI):

```powershell
cd infrastructure/bootstrap/Development   # or Production
terraform init
terraform apply -var="subscription_id=YOUR_SUBSCRIPTION_ID"
```

**2. Secrets file**, in both `env/Development` and `env/Production`:

```powershell
Copy-Item secrets.auto.tfvars.example secrets.auto.tfvars
```

Fill in `subscription_id`, `github_token` (read:packages) and `database_url`. These files are gitignored. Never commit them.

**3. Service principal for GitHub Actions (OIDC):**

```powershell
az ad sp create-for-rbac --name "sp-minato-github"
```

Add federated credentials for `repo:alandavidhenry/minato:environment:Development` and `...:environment:Production`, with audience `api://AzureADTokenExchange`. Grant **Owner** on the subscription (Contributor is not enough, because it cannot create role assignments) and **Storage Blob Data Contributor** on the state accounts.

**4. GitHub environments** (`Development`, `Production`), under Settings → Environments. Each holds its own values:

- Secrets:
  - `ARM_CLIENT_ID`, `ARM_TENANT_ID`, `ARM_SUBSCRIPTION_ID`: the service principal from step 3.
  - `DATABASE_URL`: that environment's Neon connection string.
  - `GHCR_PAT`: a token with `read:packages`. Terraform uses it as `github_token` so App Service can pull the image.
  - `CRON_SECRET`: `terraform output -raw cron_secret`. Only `reminders.yml` (Production) reads it. Its daily schedule is commented out, so the cron runs only when started by hand (see [deployment](./deployment.md#reminders-workflow)).
- Variables:
  - `BETTER_AUTH_URL`: `terraform output -raw app_service_url`.
  - `AZURE_APP_NAME`: `terraform output -raw app_service_name`.
  - `AZURE_RESOURCE_GROUP`: `terraform output -raw resource_group_name`.

Repository-level secrets (**Settings → Secrets and variables → Actions**, not an environment). The E2E job in `playwright.yml` runs without an environment, so it can only read these:

- `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`: Docker Hub login in `docker-build.yml`.
- `BETTER_AUTH_SECRET`, `CRON_SECRET`, `E2E_ADMIN_PASSWORD`, `E2E_REVIEWER_PASSWORD`: used only by the throwaway E2E database. `CRON_SECRET` here can differ from Production.

`playwright.yml` is a reusable workflow. Its callers (`pr-check.yml`, `dev-deploy.yml`, `prod-deploy.yml`) must pass secrets with `secrets: inherit`, or the four E2E secrets arrive empty.

**5. Provision via CI:** push to `main` runs `Terraform - CICD` (plan both, apply Development). For Production, push a version tag (`git tag v1.0.0; git push origin v1.0.0`), which runs `Terraform - Prod Deploy`.

**6. Deploy the app:** push to `main` for dev, or publish a GitHub release for prod. See [deployment](./deployment.md).

## Routine apply

Infra changes apply through GitHub Actions. To test locally first:

```powershell
cd infrastructure/env/Development   # or Production
terraform init
terraform plan
```

Apply locally with the SP's credentials, not your admin account (see [operations](./operations.md#key-vault-rbac)).

## AI and sign-up settings

**Terraform has not been applied for these settings.** They exist in code only until a plan and apply run in each environment.

- **`ai_foundry`**: the Foundry account and its models. See [Foundry models](#foundry-models).
- **`signup_enabled`** (top-level, default `false`): turns on self-serve sign-up at `/auth/signup`, which sets `SIGNUP_ENABLED`. Keep it `false` until `/terms` has been reviewed (steps in [operations](./operations.md#turning-on-sign-up)).

## Foundry models

Set in `ai_foundry` in each `terraform.tfvars`. Every deployment is `GlobalStandard`: you pay per token, and nothing while it is idle. Microsoft may process the text in any region.

| Setting                       | What it does                                                                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `location`                    | Region of the account. Defaults to the main `location`. Changing it replaces the account, its address and its key.                 |
| `question_model`              | Which key in `models` suggests comprehension questions. Required.                                                                  |
| `models`                      | Every model to deploy. Each key is the catalogue name, and must match an id in `src/lib/ai-models.ts`.                             |
| `draft_model`, `review_model` | Which key in `models` drafts, and which checks. Without them, drafts use the question model and the drafting model does the check. |
| `claude_organisation`         | `name`, `country_code` and `industry` of the company accepting Anthropic's terms. Needed for any Claude model.                     |

Capacity is a limit in thousands of tokens a minute, not a charge. A draft and its check can use about 30,000 tokens.

**Development** uses Sweden Central, because Claude is not offered in UK South. It lists all eight models. **Production** has only GPT-6 Luna, the question model.

**To turn on GLM:** its host, Fireworks, is outside Microsoft's EU Data Boundary commitments. Read the terms, then register it once per subscription. It can take 30 minutes. Until then, applying with GLM in `models` fails.

```powershell
az feature register --namespace Microsoft.CognitiveServices --name Fireworks.EnableDeploy --subscription <SUBSCRIPTION_ID>
az feature show --namespace Microsoft.CognitiveServices --name Fireworks.EnableDeploy --subscription <SUBSCRIPTION_ID> --query properties.state
```

**To turn on Claude:** read [Anthropic's commercial terms](https://www.anthropic.com/legal/commercial-terms). Then set `claude_organisation` to the company's real details, with its registered legal name. Applying it accepts the terms for that company. Terraform uses the `azapi` provider for these, because `azurerm` cannot send the details.

**To add or update a model:** list what a region offers, with exact names, formats and versions:

```powershell
az cognitiveservices model list -l swedencentral --subscription <SUBSCRIPTION_ID> --query "[?kind=='AIServices'].model.{name:name,format:format,version:version}" -o table
```

Terraform sets `AI_FOUNDRY_DEPLOYMENT_NAME`, `AI_FOUNDRY_RA_DEPLOYMENT_NAME`, `AI_FOUNDRY_REVIEW_DEPLOYMENT_NAME` and `AI_FOUNDRY_TEST_MODELS` from these.

## What Terraform manages

Resource group; Key Vault (RBAC-enabled); Storage account (container `documents`, table `activityLogs`); App Service plan and app (Linux, Docker, managed identity); Document Intelligence (F0); Communication Services (managed domain); Gotenberg Container App; Azure AI Foundry.

Not managed by Terraform: Docker image tags (set by GitHub Actions); the Neon schema (`prisma migrate deploy` in CI); GitHub Actions secrets (set manually, since they depend on apply output).

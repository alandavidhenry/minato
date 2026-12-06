# Environment variables

Set in `.env.local` for local development. Deployed values come from Terraform and Key Vault, and GitHub environment secrets (see [infrastructure](../infrastructure/provisioning.md)).

```env
AZURE_STORAGE_CONNECTION_STRING=
AZURE_STORAGE_CONTAINER_NAME=documents
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=
DEFAULT_ADMIN_EMAIL=
AZURE_COMMUNICATION_CONNECTION_STRING=  # Terraform via Key Vault
ACS_SENDER_ADDRESS=                     # Terraform: DoNotReply@<uuid>.azurecomm.net
USE_AZURITE=true                        # local dev only: Azurite for Storage
DATABASE_URL=                           # Neon (or local PostgreSQL)
CRON_SECRET=                            # also a GitHub Actions secret for the reminders workflow
GOTENBERG_URL=                          # e.g. http://localhost:3000 (docker run --rm -p 3000:3000 gotenberg/gotenberg:8)
GOTENBERG_BASIC_AUTH_USERNAME=          # deployed only
GOTENBERG_BASIC_AUTH_PASSWORD=          # deployed only
AI_FOUNDRY_ENDPOINT=                    # infrastructure/modules/ai_foundry/
AI_FOUNDRY_KEY=
AI_FOUNDRY_DEPLOYMENT_NAME=             # model deployment for question generation
AI_FOUNDRY_API_VERSION=                 # optional; default 2024-10-21
```

# Azure AI Foundry account (Cognitive Services, kind = "AIServices") and its
# model deployments. All are GlobalStandard, which is pay per token with no
# charge while idle. AI output is never published without a person's review.

locals {
  location_short = {
    "UK South"       = "uks"
    "uksouth"        = "uks"
    "UK West"        = "ukw"
    "ukwest"         = "ukw"
    "Sweden Central" = "swc"
    "swedencentral"  = "swc"
  }[var.location]
  name = "aif-${var.project}-${var.environment}-${local.location_short}"

  claude_models = { for name, model in var.models : name => model if model.format == "Anthropic" }
  other_models  = { for name, model in var.models : name => model if model.format != "Anthropic" }

  # Read from the resources, so that nothing uses a model before it exists
  deployment_names = merge(
    { for key, deployment in azurerm_cognitive_deployment.models : key => deployment.name },
    { for key, deployment in azapi_resource.claude_models : key => deployment.name }
  )
}

resource "azurerm_cognitive_account" "ai_foundry" {
  name                  = local.name
  location              = var.location
  resource_group_name   = var.resource_group_name
  kind                  = "AIServices"
  sku_name              = var.sku_name
  custom_subdomain_name = local.name
  tags                  = var.tags
}

# Each deployment has the model's own name, because the app's AI test page finds
# them by it.
resource "azurerm_cognitive_deployment" "models" {
  for_each = local.other_models

  name                 = each.key
  cognitive_account_id = azurerm_cognitive_account.ai_foundry.id

  model {
    format  = each.value.format
    name    = each.key
    version = each.value.version
  }

  sku {
    name     = var.model_deployment_sku_name
    capacity = each.value.capacity
  }

  version_upgrade_option = var.model_version_upgrade_option
}

# Claude needs modelProviderData, which azurerm cannot send. Creating one of
# these accepts Anthropic's Azure Marketplace terms for the organisation named.
resource "azapi_resource" "claude_models" {
  for_each = local.claude_models

  type      = "Microsoft.CognitiveServices/accounts/deployments@2025-10-01-preview"
  name      = each.key
  parent_id = azurerm_cognitive_account.ai_foundry.id

  # azapi's built-in schema does not know modelProviderData
  schema_validation_enabled = false

  body = {
    sku = {
      name     = var.model_deployment_sku_name
      capacity = each.value.capacity
    }
    properties = {
      model = {
        format  = each.value.format
        name    = each.key
        version = each.value.version
      }
      versionUpgradeOption = var.model_version_upgrade_option
      modelProviderData = {
        organizationName = var.claude_organisation.name
        countryCode      = var.claude_organisation.country_code
        industry         = var.claude_organisation.industry
      }
    }
  }

  # Azure refuses two deployment changes on one account at the same time. Each
  # provider queues its own, so this waits for azurerm's to finish.
  locks      = [azurerm_cognitive_account.ai_foundry.id]
  depends_on = [azurerm_cognitive_deployment.models]
}

resource "azurerm_key_vault_secret" "ai_foundry_endpoint" {
  name         = "ai-foundry-endpoint"
  value        = azurerm_cognitive_account.ai_foundry.endpoint
  key_vault_id = var.key_vault_id
}

resource "azurerm_key_vault_secret" "ai_foundry_key" {
  name         = "ai-foundry-key"
  value        = azurerm_cognitive_account.ai_foundry.primary_access_key
  key_vault_id = var.key_vault_id
  content_type = "text/plain"
}

project              = "minato"
environment          = "dev"
location             = "UK South"
app_service_location = "UK West"
github_username      = "alandavidhenry"

app_service_sku = "F1"
https_only      = false

key_vault = {
  sku_name = "standard"
}

storage = {
  account_tier             = "Standard"
  account_replication_type = "LRS"
  min_tls_version          = "TLS1_2"
}

storage_container = {
  name                  = "documents"
  container_access_type = "private"
}

document_intelligence = {
  sku_name = "F0"
}

ai_foundry = {
  # Claude is not offered in UK South
  location = "Sweden Central"

  # Which of the models below suggests comprehension questions. It also drafts
  # and checks risk assessments until draft_model and review_model are set.
  question_model = "gpt-6-luna"

  # Every model to deploy. All of them appear on the AI test page. Each key must
  # match an id in src/lib/ai-models.ts. capacity is thousands of tokens a
  # minute. DeepSeek is at this subscription's limit of 20.
  models = {
    "gpt-6.1-terra"            = { format = "OpenAI", version = "2026-10-26", capacity = 100 }
    "gpt-6-luna"               = { format = "OpenAI", version = "2026-09-22", capacity = 100 }
    "muse-ember-1.1"           = { format = "Meta", version = "1", capacity = 100 }
    "DeepSeek-V4-Flash"        = { format = "DeepSeek", version = "2026-04-23", capacity = 20 }
    "DeepSeek-V4.1-Flash-1017" = { format = "DeepSeek", version = "2026-10-17", capacity = 20 }

    # GLM: register Fireworks.EnableDeploy on the subscription first
    "FW-GLM-5.3-Flash" = { format = "Fireworks", version = "1", capacity = 20 }

    # Claude: fill in claude_organisation below first. Version 2 is hosted by
    # Azure, version 1 by Anthropic.
    "claude-haiku-5-5"  = { format = "Anthropic", version = "2", capacity = 50 }
    "claude-sonnet-5-6" = { format = "Anthropic", version = "2", capacity = 50 }
  }

  # Azure uses these details to accept Anthropic's terms, so they must be real.
  claude_organisation = {
    name         = "Minato"
    country_code = "GB"
    industry     = "technology"
  }
}

default_admin_email = "alandavidhenry@outlook.com"

# sp-terraform-minato - deploying principal (local applies + CI/CD)
kv_deployer_object_id = "7b1732f1-3e33-40b4-b134-0321b61a8444"

extra_app_settings = {
  # Storage proxy host for dev blob accessIm
  "AZURE_STORAGE_PROXY_HOST"            = "stminatodevuks01.blob.core.windows.net"
  "SCM_DO_BUILD_DURING_DEPLOYMENT"      = "true"
  "WEBSITE_NODE_DEFAULT_VERSION"        = "~24"
  "WEBSITES_CONTAINER_START_TIME_LIMIT" = "600"
  "WEBSITES_ENABLE_APP_SERVICE_STORAGE" = "true"
  "WEBSITES_PORT"                       = "8080"
}

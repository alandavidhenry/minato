project              = "minato"
environment          = "prod"
location             = "UK South"
app_service_location = "UK West"
github_username      = "alandavidhenry"

app_service_sku = "F1"
https_only      = true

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
  # Which of the models below suggests comprehension questions
  question_model = "gpt-6-luna"

  # capacity is thousands of tokens a minute
  models = {
    "gpt-6-luna" = { format = "OpenAI", version = "2026-09-22", capacity = 20 }
  }
}

default_admin_email = "alandavidhenry@outlook.com"

# sp-terraform-minato - deploying principal (local applies + CI/CD)
kv_deployer_object_id = "7b1732f1-3e33-40b4-b134-0321b61a8444"

extra_app_settings = {
  "WEBSITES_PORT"                       = "8080"
  "SCM_DO_BUILD_DURING_DEPLOYMENT"      = "true"
  "WEBSITE_NODE_DEFAULT_VERSION"        = "~24"
  "WEBSITES_CONTAINER_START_TIME_LIMIT" = "600"
  "WEBSITES_ENABLE_APP_SERVICE_STORAGE" = "true"
  "WEBSITES_PORT"                       = "8080"
}

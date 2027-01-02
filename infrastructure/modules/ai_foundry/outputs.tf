output "ai_foundry_id" {
  description = "The ID of the AI Foundry (Cognitive Services) account"
  value       = azurerm_cognitive_account.ai_foundry.id
}

output "ai_foundry_endpoint" {
  description = "The endpoint of the AI Foundry account"
  value       = azurerm_cognitive_account.ai_foundry.endpoint
}

output "question_deployment_name" {
  description = "Deployment that suggests comprehension questions"
  value       = local.deployment_names[var.question_model]
}

output "draft_deployment_name" {
  description = "Deployment that drafts risk assessments; the question deployment when none is chosen"
  value       = local.deployment_names[coalesce(var.draft_model, var.question_model)]
}

output "review_deployment_name" {
  description = "Deployment that checks each draft; the drafting one when none is chosen"
  value       = local.deployment_names[coalesce(var.review_model, var.draft_model, var.question_model)]
}

output "model_deployment_names" {
  description = "Deployments the AI test page can use"
  value       = sort(values(local.deployment_names))
}

output "ai_foundry_primary_key" {
  description = "The primary access key for the AI Foundry account"
  value       = azurerm_cognitive_account.ai_foundry.primary_access_key
  sensitive   = true
}

output "ai_foundry_endpoint_secret_versionless_id" {
  description = "The versionless ID of the AI Foundry endpoint secret"
  value       = azurerm_key_vault_secret.ai_foundry_endpoint.versionless_id
}

output "ai_foundry_key_secret_versionless_id" {
  description = "The versionless ID of the AI Foundry key secret"
  value       = azurerm_key_vault_secret.ai_foundry_key.versionless_id
}

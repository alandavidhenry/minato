variable "project" {
  description = "Project name"
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "resource_group_name" {
  description = "The name of the resource group"
  type        = string
}

variable "location" {
  description = "Azure region for the AI Foundry (Cognitive Services) account"
  type        = string
}

variable "sku_name" {
  description = "SKU of the Cognitive Services account itself (S0 is the only standard pay-as-you-go tier — actual usage cost comes from the per-model deployment, not this)"
  type        = string
  default     = "S0"
}

variable "models" {
  description = "Models to deploy, keyed by exact catalogue name. capacity is a limit in thousands of tokens per minute, not a charge"
  type = map(object({
    format   = string
    version  = string
    capacity = number
  }))
  nullable = false
}

variable "question_model" {
  description = "Key in models that suggests comprehension questions"
  type        = string
  nullable    = false

  validation {
    condition     = contains(keys(var.models), var.question_model)
    error_message = "question_model must be one of the keys in models."
  }
}

variable "draft_model" {
  description = "Key in models that drafts risk assessments, or null for the question model"
  type        = string
  default     = null

  validation {
    condition     = var.draft_model == null || contains(keys(var.models), coalesce(var.draft_model, "-"))
    error_message = "draft_model must be one of the keys in models."
  }
}

variable "review_model" {
  description = "Key in models that checks each draft, or null for the drafting model"
  type        = string
  default     = null

  validation {
    condition     = var.review_model == null || contains(keys(var.models), coalesce(var.review_model, "-"))
    error_message = "review_model must be one of the keys in models."
  }
}

variable "claude_organisation" {
  description = "The organisation accepting Anthropic's terms: legal name, two-letter country code and industry. Needed for any Claude model"
  type = object({
    name         = string
    country_code = string
    industry     = string
  })
  default = null

  validation {
    condition     = var.claude_organisation != null || alltrue([for model in values(var.models) : model.format != "Anthropic"])
    error_message = "Claude models need claude_organisation, because Azure uses it to accept Anthropic's terms."
  }

  validation {
    condition = var.claude_organisation == null || contains(
      ["technology", "finance", "healthcare", "education", "retail", "manufacturing", "government", "media", "other"],
      try(var.claude_organisation.industry, "")
    )
    error_message = "industry must be technology, finance, healthcare, education, retail, manufacturing, government, media or other."
  }
}

variable "model_deployment_sku_name" {
  description = "Deployment SKU — GlobalStandard is the cheapest serverless pay-per-token option with no reserved capacity; DataZoneStandard/Standard pin to a specific region/data zone instead"
  type        = string
  default     = "GlobalStandard"
}

variable "model_version_upgrade_option" {
  description = "What happens when this model version is retired. NoAutoUpgrade prevents Azure silently swapping the deployed model (and its cost/behaviour) out from under you; you upgrade deliberately instead"
  type        = string
  default     = "NoAutoUpgrade"
}

variable "tags" {
  description = "Tags to apply to resources"
  type        = map(string)
  default     = {}
}

variable "key_vault_id" {
  description = "The ID of the Key Vault to store secrets"
  type        = string
}

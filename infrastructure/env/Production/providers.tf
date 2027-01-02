terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 5.0"
    }
    azapi = {
      source  = "Azure/azapi"
      version = "~> 2.14"
    }
    time = {
      source  = "hashicorp/time"
      version = "~> 0.14"
    }
  }
  required_version = ">= 1.16.0"

  backend "azurerm" {
    resource_group_name  = "rg-terraform-state-prod-uks"
    storage_account_name = "tfstateminatoproduks"
    container_name       = "tfstateprod"
    key                  = "minato-prod.tfstate"
  }
}

provider "azurerm" {
  features {
    key_vault {
      purge_soft_delete_on_destroy    = true
      recover_soft_deleted_key_vaults = true
    }
  }
}

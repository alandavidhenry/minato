# Navigate to your infrastructure directory
Set-Location ./infrastructure

# Get Terraform outputs
$storage_connection_string = (terraform output -raw storage_connection_string)
$storage_container_name = (terraform output -raw storage_container_name)
$app_service_url = (terraform output -raw app_service_url)
$nextauth_secret = (terraform output -raw nextauth_secret)

# Create .env.local content
$envContent = @"
# Azure Storage
AZURE_STORAGE_CONNECTION_STRING=$storage_connection_string
AZURE_STORAGE_CONTAINER_NAME=$storage_container_name

# Better Auth
BETTER_AUTH_SECRET=$nextauth_secret
BETTER_AUTH_URL=$app_service_url

# Default admin (will be granted tenant admin rights by scripts/seed-admin.js)
DEFAULT_ADMIN_EMAIL=alandavidhenry@outlook.com
"@

# Write to .env.local file
$envContent | Out-File -FilePath "../.env.local" -Encoding utf8

Write-Host ".env.local file generated successfully!"

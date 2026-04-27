param(
  [Parameter(Mandatory = $true)] [string] $OrganizationUrl,
  [Parameter(Mandatory = $true)] [string] $ProjectName,
  [Parameter(Mandatory = $true)] [string] $RepositoryName,
  [Parameter(Mandatory = $true)] [string] $PipelineName = "m365-security-assessment",
  [Parameter(Mandatory = $false)] [string] $Branch = "main"
)

$ErrorActionPreference = "Stop"

Write-Host "==> Ensuring Azure CLI login/session"
az account show 1>$null 2>$null
if ($LASTEXITCODE -ne 0) {
  az login | Out-Null
}

Write-Host "==> Installing Azure DevOps CLI extension"
az extension add --name azure-devops --only-show-errors 1>$null 2>$null
az extension update --name azure-devops --only-show-errors 1>$null 2>$null

Write-Host "==> Configuring Azure DevOps defaults"
az devops configure --defaults organization=$OrganizationUrl project=$ProjectName | Out-Null

Write-Host "==> Creating or reusing pipeline"
$existing = az pipelines list --query "[?name=='$PipelineName'] | [0].id" -o tsv
if ([string]::IsNullOrWhiteSpace($existing)) {
  $pipelineId = az pipelines create `
    --name $PipelineName `
    --repository $RepositoryName `
    --repository-type tfsgit `
    --branch $Branch `
    --yml-path "azure-pipelines.yml" `
    --skip-first-run true `
    --query "id" -o tsv
  Write-Host "Created pipeline id: $pipelineId"
} else {
  $pipelineId = $existing
  Write-Host "Pipeline already exists. id: $pipelineId"
}

Write-Host ""
Write-Host "Next step (required): set pipeline variables/secrets in Azure DevOps UI or CLI."
Write-Host "Recommended variables:"
Write-Host "azureSubscription, resourceGroupName, location, namePrefix, webAppName, deploySql, deployStorage"
Write-Host "Required secrets:"
Write-Host "SQL_ADMIN_LOGIN, SQL_ADMIN_PASSWORD, SESSION_SECRET, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, AZURE_TENANT_ID"
Write-Host "And settings:"
Write-Host "CLIENT_ORIGIN, OAUTH_REDIRECT_URI, GRAPH_SCOPES, AZURE_SQL_CONNECTION_STRING (optional), AZURE_STORAGE_CONNECTION_STRING (optional)"
Write-Host ""
Write-Host "Queue first run:"
Write-Host "az pipelines run --id $pipelineId --branch $Branch"

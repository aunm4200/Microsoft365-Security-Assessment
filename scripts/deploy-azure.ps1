param(
  [Parameter(Mandatory = $true)] [string] $SubscriptionId,
  [Parameter(Mandatory = $true)] [string] $ResourceGroupName,
  [Parameter(Mandatory = $true)] [string] $Location,
  [Parameter(Mandatory = $true)] [string] $NamePrefix,
  [Parameter(Mandatory = $true)] [string] $SqlAdminLogin,
  [Parameter(Mandatory = $true)] [string] $SqlAdminPassword,
  [Parameter(Mandatory = $true)] [string] $SessionSecret,
  [Parameter(Mandatory = $true)] [string] $ClientOrigin,
  [Parameter(Mandatory = $true)] [string] $AzureClientId,
  [Parameter(Mandatory = $true)] [string] $AzureClientSecret,
  [Parameter(Mandatory = $true)] [string] $AzureTenantId,
  [Parameter(Mandatory = $true)] [string] $OAuthRedirectUri,
  [Parameter(Mandatory = $true)] [string] $GraphScopes,
  [Parameter(Mandatory = $false)] [switch] $DeploySql = $true,
  [Parameter(Mandatory = $false)] [switch] $DeployStorage = $true
)

$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$infraTemplate = Join-Path $repoRoot "infra\main.bicep"
$sqlSchemaPath = Join-Path $repoRoot "sql\schema.sql"
$outDir = Join-Path $repoRoot "out"
$stageDir = Join-Path $repoRoot ".deploy_stage"
$zipPath = Join-Path $outDir "app.zip"

function Assert-AzSuccess([string] $step) {
  if ($LASTEXITCODE -ne 0) {
    throw "Azure CLI step failed: $step (exit code $LASTEXITCODE)"
  }
}

# Compress-Archive on Windows can embed '\' in entry paths; Kudu (Linux) rejects that with HTTP 400.
# Build a normal ZIP for Linux: entry names use '/' only. Requires .NET (PowerShell 5+).
function New-LinuxWebAppZip {
  param(
    [Parameter(Mandatory = $true)] [string] $SourceDirectory,
    [Parameter(Mandatory = $true)] [string] $DestinationPath
  )
  if (Test-Path $DestinationPath) {
    Remove-Item -LiteralPath $DestinationPath -Force
  }
  $sourceRoot = (Resolve-Path -LiteralPath $SourceDirectory).Path.TrimEnd('\', '/')
  $parent = Split-Path -Parent $DestinationPath
  if ($parent -and -not (Test-Path -LiteralPath $parent)) {
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
  }
  $destFull = [System.IO.Path]::GetFullPath($DestinationPath)
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zipStream = [System.IO.File]::Open(
    $destFull,
    [System.IO.FileMode]::Create,
    [System.IO.FileAccess]::Write,
    [System.IO.FileShare]::None
  )
  try {
    $zip = [System.IO.Compression.ZipArchive]::new(
      $zipStream,
      [System.IO.Compression.ZipArchiveMode]::Create,
      $false
    )
    try {
      $files = Get-ChildItem -LiteralPath $sourceRoot -Recurse -File
      foreach ($f in $files) {
        $rel = $f.FullName.Substring($sourceRoot.Length).TrimStart([char[]]@([char]'\', [char]'/'))
        if ([string]::IsNullOrEmpty($rel)) { continue }
        $entryName = $rel.Replace([char]'\', [char]'/')
        $entry = $zip.CreateEntry(
          $entryName,
          [System.IO.Compression.CompressionLevel]::Optimal
        )
        $es = $entry.Open()
        try {
          $in = [System.IO.File]::OpenRead($f.FullName)
          try { $in.CopyTo($es) } finally { $in.Dispose() }
        }
        finally { $es.Dispose() }
      }
    }
    finally { $zip.Dispose() }
  }
  finally { $zipStream.Dispose() }
}

Write-Host "==> Ensuring Azure CLI login/session"
az account show 1>$null 2>$null
if ($LASTEXITCODE -ne 0) {
  az login | Out-Null
  Assert-AzSuccess "az login"
}
az account set --subscription $SubscriptionId
Assert-AzSuccess "az account set"

Write-Host "==> Creating resource group"
az group create --name $ResourceGroupName --location $Location | Out-Null
Assert-AzSuccess "az group create"

Write-Host "==> Deploying infrastructure with Bicep"
# Azure CLI/Bicep expects JSON booleans (lowercase). PowerShell "True" breaks parsing.
$deploySqlParam = if ($DeploySql) { "true" } else { "false" }
$deployStorageParam = if ($DeployStorage) { "true" } else { "false" }
$deployOut = az deployment group create `
  --resource-group $ResourceGroupName `
  --template-file $infraTemplate `
  --parameters `
    namePrefix=$NamePrefix `
    location=$Location `
    deploySql=$deploySqlParam `
    deployStorage=$deployStorageParam `
    sqlAdminLogin=$SqlAdminLogin `
    sqlAdminPassword=$SqlAdminPassword `
  --query "properties.outputs" -o json
Assert-AzSuccess "az deployment group create"

$outputs = $deployOut | ConvertFrom-Json
$webAppName = $outputs.webAppName.value
$sqlServerName = $outputs.sqlServerName.value
$sqlDatabaseName = $outputs.sqlDatabaseName.value
$storageAccountName = $outputs.storageAccountName.value

if ([string]::IsNullOrWhiteSpace($webAppName)) {
  throw "Deployment output 'webAppName' is empty. Infrastructure deployment did not complete successfully."
}

# Apply app settings BEFORE zip deploy. If "az webapp deploy" times out, the old script would throw and
# never set AZURE_TENANT_ID / AZURE_CLIENT_ID / AZURE_CLIENT_SECRET — sign-in then returns JSON errors.
$sqlConn = ""
if ($DeploySql -and $sqlServerName -and $sqlDatabaseName) {
  $sqlConn = "Server=tcp:$sqlServerName.database.windows.net,1433;Database=$sqlDatabaseName;User ID=$SqlAdminLogin;Password=$SqlAdminPassword;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;"
}

$storageConn = ""
if ($DeployStorage -and $storageAccountName) {
  $storageKey = az storage account keys list -g $ResourceGroupName -n $storageAccountName --query "[0].value" -o tsv
  Assert-AzSuccess "az storage account keys list"
  $storageConn = "DefaultEndpointsProtocol=https;AccountName=$storageAccountName;AccountKey=$storageKey;EndpointSuffix=core.windows.net"
}

Write-Host "==> Applying application settings (Entra, session, data plane)"
az webapp config appsettings set `
  --resource-group $ResourceGroupName `
  --name $webAppName `
  --settings `
    SCM_DO_BUILD_DURING_DEPLOYMENT=false `
    NODE_ENV=production `
    SESSION_SECRET="$SessionSecret" `
    CLIENT_ORIGIN="$ClientOrigin" `
    AZURE_CLIENT_ID="$AzureClientId" `
    AZURE_CLIENT_SECRET="$AzureClientSecret" `
    AZURE_TENANT_ID="$AzureTenantId" `
    OAUTH_REDIRECT_URI="$OAuthRedirectUri" `
    GRAPH_SCOPES="$GraphScopes" `
    AZURE_SQL_CONNECTION_STRING="$sqlConn" `
    AZURE_STORAGE_CONNECTION_STRING="$storageConn" `
    AZURE_STORAGE_REPORTS_CONTAINER=assessment-reports | Out-Null
Assert-AzSuccess "az webapp config appsettings set"

Write-Host "==> Building app"
Push-Location $repoRoot
npm ci
npm run build
# Prebuilt prod deps: zip must include node_modules. Oryx "npm install" in deploy often breaks npm
# workspaces; the worker was exiting and the site stayed "Starting" until timeout.
npm prune --omit=dev
Pop-Location

Write-Host "==> Preparing deployment package"
if (Test-Path $outDir) { Remove-Item -Recurse -Force $outDir }
if (Test-Path $stageDir) { Remove-Item -Recurse -Force $stageDir }
New-Item -ItemType Directory -Path $outDir | Out-Null
# Include root node_modules (workspaces are hoisted there). Exclude heavy/dev-only trees we never need at runtime.
robocopy $repoRoot $stageDir /MIR /XD .git .deploy_stage out .cursor .vscode 1>$null
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
New-LinuxWebAppZip -SourceDirectory $stageDir -DestinationPath $zipPath
Remove-Item -Recurse -Force $stageDir

# Async: exit after the zip is received; the previous sync deploy waited for a healthy "Started" and
# often hit 10+ minutes. Settings are already applied; the site may need a few minutes to pick up the new run.
Write-Host "==> Deploying zip package to App Service (async; no long startup wait)"
az webapp deploy `
  --resource-group $ResourceGroupName `
  --name $webAppName `
  --src-path $zipPath `
  --type zip `
  --async true | Out-Null
Assert-AzSuccess "az webapp deploy"

if ($DeploySql -and $sqlServerName -and $sqlDatabaseName) {
  Write-Host "==> Creating SQL table schema"
  az sql server firewall-rule create -g $ResourceGroupName -s $sqlServerName -n "AllowAzureServices" --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0 | Out-Null
  Assert-AzSuccess "az sql server firewall-rule create"
  az sql db query `
    --resource-group $ResourceGroupName `
    --server $sqlServerName `
    --name $sqlDatabaseName `
    --admin-user $SqlAdminLogin `
    --admin-password $SqlAdminPassword `
    --file $sqlSchemaPath | Out-Null
  Assert-AzSuccess "az sql db query"
}

$hostname = az webapp show -g $ResourceGroupName -n $webAppName --query "defaultHostName" -o tsv
Assert-AzSuccess "az webapp show"
Write-Host ""
Write-Host "Deployment complete."
Write-Host "Web App: https://$hostname"
Write-Host "Health: https://$hostname/health"
Write-Host "Mock test: https://$hostname/api/assessment/mock?framework=cis-m365"

<#
.SYNOPSIS
  Push the current branch only to the Azure DevOps remote (default name: azure).

.EXAMPLE
  git remote add azure https://dev.azure.com/org/project/_git/repo
  .\scripts\push-azure.ps1

.EXAMPLE
  .\scripts\push-azure.ps1 -Remote ado -Branch main -SetUpstream
#>
param(
  [Parameter(Mandatory = $false)]
  [string] $Branch,
  [string] $Remote = "azure",
  [switch] $SetUpstream,
  [switch] $DryRun
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $repoRoot

if (-not (Test-Path (Join-Path $repoRoot ".git"))) {
  throw "No .git folder in $repoRoot."
}

if ([string]::IsNullOrWhiteSpace($Branch)) {
  $Branch = git branch --show-current 2>$null
  if ([string]::IsNullOrWhiteSpace($Branch)) {
    throw "Detached HEAD or no branch. Pass -Branch main or checkout a branch."
  }
}

git remote get-url $Remote 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw "Remote '$Remote' not found. Add it: git remote add $Remote https://dev.azure.com/<org>/<project>/_git/<repo>"
}

$url = git remote get-url $Remote
Write-Host "==> Pushing $Branch -> $Remote ($url)"

if ($DryRun) {
  git push --dry-run $Remote $Branch
  if ($LASTEXITCODE -ne 0) { throw "git push --dry-run failed (exit $LASTEXITCODE)" }
  exit 0
}

if ($SetUpstream) {
  git push -u $Remote $Branch
}
else {
  git push $Remote $Branch
}

if ($LASTEXITCODE -ne 0) {
  throw "git push failed (exit code $LASTEXITCODE)"
}

Write-Host "Done. Azure DevOps remote '$Remote' updated."

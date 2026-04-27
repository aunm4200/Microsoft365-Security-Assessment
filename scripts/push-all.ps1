<#
.SYNOPSIS
  Push the current branch to GitHub and Azure DevOps in one shot.

.REQUIREMENTS
  - Repo root next to scripts: git clone layout with .git folder.
  - Two remotes configured (names default to origin = GitHub, azure = Azure DevOps).
  - Authentication: Git Credential Manager, PAT in git credential store, or SSH remotes.

.EXAMPLE
  git remote add origin https://github.com/youruser/m365-security-assessment.git
  git remote add azure https://dev.azure.com/yourorg/yourproject/_git/m365-security-assessment
  .\scripts\push-all.ps1

.EXAMPLE
  .\scripts\push-all.ps1 -Branch main -SetUpstream
#>
param(
  [Parameter(Mandatory = $false)]
  [string] $Branch,
  [string] $GitHubRemote = "origin",
  [string] $AzureRemote = "azure",
  [switch] $SetUpstream,
  [switch] $DryRun
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $repoRoot

if (-not (Test-Path (Join-Path $repoRoot ".git"))) {
  throw "No .git folder in $repoRoot. Run: git init   then add remotes and commit before pushing."
}

if ([string]::IsNullOrWhiteSpace($Branch)) {
  $Branch = git branch --show-current 2>$null
  if ([string]::IsNullOrWhiteSpace($Branch)) {
    throw "Detached HEAD or no branch. Checkout a branch (e.g. git checkout -b main) or pass -Branch."
  }
}

function Test-Remote([string] $name) {
  git remote get-url $name 2>$null | Out-Null
  return ($LASTEXITCODE -eq 0)
}

function Push-One([string] $remoteName) {
  if (-not (Test-Remote $remoteName)) {
    Write-Warning "Remote '$remoteName' is not configured. Skip. Add it with: git remote add $remoteName <url>"
    return
  }

  Write-Host "==> Pushing $Branch -> $remoteName ($(git remote get-url $remoteName))"
  if ($DryRun) {
    Write-Host "(dry-run)"
    git push --dry-run $remoteName $Branch
    Assert-GitOk "git push --dry-run $remoteName"
    return
  }

  if ($SetUpstream) {
    git push -u $remoteName $Branch
  }
  else {
    git push $remoteName $Branch
  }
  Assert-GitOk "git push $remoteName $Branch"
}

function Assert-GitOk([string] $step) {
  if ($LASTEXITCODE -ne 0) {
    throw "Git failed: $step (exit code $LASTEXITCODE)"
  }
}

Push-One -remoteName $GitHubRemote
Push-One -remoteName $AzureRemote

Write-Host ""
Write-Host "Done. Both remotes updated for branch '$Branch'."

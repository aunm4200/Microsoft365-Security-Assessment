# Deployment Automation Scripts

## 1) One-shot Azure deployment (CLI + PowerShell)

From repo root:

```powershell
.\scripts\deploy-azure.ps1 `
  -SubscriptionId "<subscription-guid>" `
  -ResourceGroupName "rg-m365-assessment-prod" `
  -Location "eastus" `
  -NamePrefix "m365assessprod" `
  -SqlAdminLogin "sqladminuser" `
  -SqlAdminPassword "<strong-password>" `
  -SessionSecret "<long-random-secret>" `
  -ClientOrigin "https://m365assessprod-web.azurewebsites.net" `
  -AzureClientId "<entra-app-client-id>" `
  -AzureClientSecret "<entra-app-secret>" `
  -AzureTenantId "<entra-tenant-id>" `
  -OAuthRedirectUri "https://m365assessprod-web.azurewebsites.net/api/auth/callback" `
  -GraphScopes "openid,profile,offline_access,User.Read,Directory.Read.All,Policy.Read.All,SecurityEvents.Read.All,IdentityRiskyUser.Read.All,Reports.Read.All" `
  -DeploySql `
  -DeployStorage
```

This script does:

1. `az deployment group create` (Bicep infra)
2. `npm ci && npm run build`
3. Zip deploy to App Service
4. Apply app settings
5. Optional SQL schema creation

## 2) Create Azure DevOps pipeline from CLI

```powershell
.\scripts\setup-azdo-pipeline.ps1 `
  -OrganizationUrl "https://dev.azure.com/<org>" `
  -ProjectName "<project>" `
  -RepositoryName "<repo>" `
  -PipelineName "m365-security-assessment" `
  -Branch "main"
```

After pipeline creation, set variables/secrets (listed by the script), then run:

```powershell
az pipelines run --name "m365-security-assessment" --branch main
```

## 3) Push to GitHub and Azure DevOps from one machine

Create **two empty** repositories (GitHub under your profile, Azure Repos in your org project), then:

```powershell
cd <repo-root>

git remote add origin https://github.com/<you>/<repo>.git
git remote add azure https://dev.azure.com/<org>/<project>/_git/<repo>

On **Azure DevOps** (including `*.visualstudio.com`), the remote must include **`/_git/<repository-name>`**. A project-only URL like `.../Microsoft%20365%20Security%20Assessment` will fail with “repository not found”. Copy the **HTTPS clone URL** from **Repos → Files → Clone**. To fix an existing remote: `git remote set-url azure "<clone-url>"`.

# First time only on each branch:
git checkout -b main   # if needed
git add .
git commit -m "Initial commit"
.\scripts\push-all.ps1 -SetUpstream

# Later:
git push origin main && git push azure main
# or simply:
.\scripts\push-all.ps1
```

Use **HTTPS** URLs above so Git Credential Manager can store a GitHub PAT and Azure DevOps PAT (or sign in via browser). **SSH** works too if both remotes use `git@github.com:...` and `git@ssh.dev.azure.com:v3/...` form.

Optional: rename remotes (`-GitHubRemote`, `-AzureRemote`) if you prefer different names.

### Push only to Azure DevOps (skip GitHub)

If your `azure` remote points at your org repo and you do **not** want to push to GitHub in that session:

```powershell
.\scripts\push-azure.ps1
```

Use `-SetUpstream` the first time you track `azure/main`. Your personal `origin` remote is unchanged; this script simply never calls it.

If push is **rejected (fetch first)** / **non-fast-forward**, the remote `main` has commits you do not have locally (e.g. README created in Azure Repos, or someone else pushed). This is **not** branch policy—it means you need to integrate first:

```powershell
git fetch azure
git pull azure main --rebase
.\scripts\push-azure.ps1
```

Resolve any merge conflicts if prompted. Branch policies would typically show a different error after the push **reaches** the server (e.g. required reviewers).

## Notes

- Install Azure CLI and sign in first: `az login`
- For Azure DevOps CLI commands, ensure PAT/session is valid for your org/project.
- Do not commit real secrets into files.

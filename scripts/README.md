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

## Notes

- Install Azure CLI and sign in first: `az login`
- For Azure DevOps CLI commands, ensure PAT/session is valid for your org/project.
- Do not commit real secrets into files.

# Azure infrastructure notes

## Components

| Area | Purpose |
|------|---------|
| **Azure App Service (Linux, Node 20)** | Hosts API + built React app from `client/dist` served by Express in production. |
| **Azure SQL Database** | Stores `AssessmentRuns` (see `sql/schema.sql`). Use managed identity or SQL auth via Key Vault references. |
| **Azure Storage Account (Blob)** | Optional JSON exports from `exportReportToBlob` (container name via `AZURE_STORAGE_REPORTS_CONTAINER`). |
| **Microsoft Entra app registration** | Confidential client: redirect URI `https://<app>.azurewebsites.net/api/auth/callback` (and dev URIs). |
| **Azure DevOps** | Multi-stage pipeline in `azure-pipelines.yml`: Build -> DeployInfra (Bicep) -> DeployApp (zip deploy + app settings). |

## Infrastructure as code (Bicep)

Files:

- `infra/main.bicep`
- `infra/main.parameters.json` (example only; do not keep real secrets here)

Resources deployed:

- Log Analytics workspace
- Application Insights
- Linux App Service Plan
- Linux Web App (`NODE|20-lts`, system-assigned managed identity)
- Optional Azure SQL server + DB
- Optional Storage account + `assessment-reports` container

## Entra configuration

1. Register a **Web** app; add client secret (prefer certificate in production).
2. Redirect URIs: local `http://localhost:4000/api/auth/callback` and production API URL.
3. **API permissions** (Microsoft Graph, **Delegated**): match `GRAPH_SCOPES` in `server/.env.example`. Grant **admin consent** where required (`Directory.Read.All`, `Policy.Read.All`, security read scopes).
4. Front-channel logout is optional; session cookie is cleared via `/api/auth/logout`.

## App Service settings

Set application settings (names align with `server/.env.example`):

- `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID`
- `OAUTH_REDIRECT_URI` (production callback on the API host)
- `GRAPH_SCOPES`
- `SESSION_SECRET` (long random)
- `CLIENT_ORIGIN` (URL of the React site — App Service static web or CDN, or same host if you serve built `client/dist` from Express later)
- Optional: `AZURE_SQL_CONNECTION_STRING`, `AZURE_STORAGE_CONNECTION_STRING`

## Azure DevOps pipeline setup

Set these pipeline variables/secrets before running CI/CD:

- `azureSubscription` (service connection name)
- `resourceGroupName`
- `location`
- `namePrefix`
- `webAppName` (defaults to `${namePrefix}-web`)
- `SQL_ADMIN_LOGIN` (secret)
- `SQL_ADMIN_PASSWORD` (secret)
- `SESSION_SECRET` (secret)
- `CLIENT_ORIGIN`
- `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID` (secrets where applicable)
- `OAUTH_REDIRECT_URI`
- `GRAPH_SCOPES`
- `AZURE_SQL_CONNECTION_STRING` (optional)
- `AZURE_STORAGE_CONNECTION_STRING` (optional)

Pipeline behavior:

1. Build and package application
2. Deploy infrastructure using `az deployment group create`
3. Zip deploy app to App Service
4. Apply app settings

## CORS and cookies

The API uses `credentials: true` and `sameSite: 'lax'`. In production, serve the SPA from a stable origin listed in `CLIENT_ORIGIN` and use **HTTPS** everywhere so the session cookie is `Secure`.

## Hardening (next steps)

- Replace in-memory session with **Azure Cache for Redis** or SQL session store.
- Store secrets in **Key Vault** references from App Service.
- Add **Application Insights** (see your App Insights skill) for API and dependency telemetry.

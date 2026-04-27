targetScope = 'resourceGroup'

@description('Location for all resources.')
param location string = resourceGroup().location

@description('Prefix for resource names (lowercase letters/numbers).')
param namePrefix string

@description('App Service plan SKU name.')
param appServicePlanSku string = 'P1v3'

@description('SQL admin username (use secure variable in pipeline).')
param sqlAdminLogin string

@secure()
@description('SQL admin password (use secure variable in pipeline).')
param sqlAdminPassword string

@description('Create Azure SQL resources.')
param deploySql bool = true

@description('Create Azure Storage resources.')
param deployStorage bool = true

@description('Tags for resources.')
param tags object = {}

var webAppName = '${namePrefix}-web'
var planName = '${namePrefix}-plan'
var appInsightsName = '${namePrefix}-appi'
var logWorkspaceName = '${namePrefix}-log'
var sqlServerName = toLower('${namePrefix}-sql')
var sqlDbName = '${namePrefix}-db'
// Storage account names: 3–24 chars, lowercase letters and numbers only. uniqueString() is 13 chars.
var storageBase = toLower(replace(namePrefix, '-', ''))
var storageUnique = uniqueString(resourceGroup().id)
var storagePrefixMax = 24 - length(storageUnique)
var storagePrefix = length(storageBase) > storagePrefixMax ? substring(storageBase, 0, storagePrefixMax) : storageBase
var storageName = '${storagePrefix}${storageUnique}'

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: logWorkspaceName
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

resource appInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: appInsightsName
  location: location
  kind: 'web'
  tags: tags
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: workspace.id
  }
}

resource appServicePlan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: planName
  location: location
  tags: tags
  sku: {
    name: appServicePlanSku
    tier: appServicePlanSku == 'F1' ? 'Free' : 'PremiumV3'
    size: appServicePlanSku
    capacity: 1
  }
  kind: 'linux'
  properties: {
    reserved: true
  }
}

resource webApp 'Microsoft.Web/sites@2023-12-01' = {
  name: webAppName
  location: location
  tags: tags
  kind: 'app,linux'
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    serverFarmId: appServicePlan.id
    httpsOnly: true
    siteConfig: {
      // Run Node directly: npm monorepo `start` uses `npm -w` and can fail on the Oryx/startup path.
      appCommandLine: 'node server/src/index.js'
      linuxFxVersion: 'NODE|20-lts'
      minTlsVersion: '1.2'
      alwaysOn: true
      appSettings: [
        {
          // Ship node_modules in the zip and do not re-run Oryx npm install (npm workspaces is flaky there).
          name: 'SCM_DO_BUILD_DURING_DEPLOYMENT'
          value: 'false'
        }
        {
          name: 'NODE_ENV'
          value: 'production'
        }
        {
          name: 'APPINSIGHTS_INSTRUMENTATIONKEY'
          value: appInsights.properties.InstrumentationKey
        }
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: appInsights.properties.ConnectionString
        }
      ]
    }
  }
}

resource sqlServer 'Microsoft.Sql/servers@2023-08-01-preview' = if (deploySql) {
  name: sqlServerName
  location: location
  tags: tags
  properties: {
    administratorLogin: sqlAdminLogin
    administratorLoginPassword: sqlAdminPassword
    version: '12.0'
    publicNetworkAccess: 'Enabled'
  }
}

resource sqlDb 'Microsoft.Sql/servers/databases@2023-08-01-preview' = if (deploySql) {
  parent: sqlServer
  name: sqlDbName
  location: location
  tags: tags
  sku: {
    name: 'S0'
    tier: 'Standard'
    capacity: 10
  }
  properties: {
    zoneRedundant: false
  }
}

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = if (deployStorage) {
  name: storageName
  location: location
  tags: tags
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
    accessTier: 'Hot'
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = if (deployStorage) {
  parent: storage
  name: 'default'
}

resource reportsContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = if (deployStorage) {
  parent: blobService
  name: 'assessment-reports'
  properties: {
    publicAccess: 'None'
  }
}

output webAppName string = webApp.name
output webAppDefaultHostName string = webApp.properties.defaultHostName
output appInsightsConnectionString string = appInsights.properties.ConnectionString
output sqlServerName string = deploySql ? sqlServer.name : ''
output sqlDatabaseName string = deploySql ? sqlDb.name : ''
output storageAccountName string = deployStorage ? storage.name : ''

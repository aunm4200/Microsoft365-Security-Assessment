-- Azure SQL Database: assessment run history (optional)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AssessmentRuns')
BEGIN
  CREATE TABLE dbo.AssessmentRuns (
    Id NVARCHAR(64) NOT NULL PRIMARY KEY,
    TenantId NVARCHAR(64) NOT NULL,
    Username NVARCHAR(256) NOT NULL,
    PayloadJson NVARCHAR(MAX) NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  );
  CREATE INDEX IX_AssessmentRuns_Tenant_Created
    ON dbo.AssessmentRuns (TenantId, CreatedAt DESC);
END;

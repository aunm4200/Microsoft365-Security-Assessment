-- Azure SQL Database: assessment run history
-- Run this script once against your database (idempotent).

-- ── Initial table creation ──────────────────────────────────────────────────
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AssessmentRuns')
BEGIN
  CREATE TABLE dbo.AssessmentRuns (
    Id          NVARCHAR(64)  NOT NULL PRIMARY KEY,
    TenantId    NVARCHAR(64)  NOT NULL,
    Username    NVARCHAR(256) NOT NULL,
    PayloadJson NVARCHAR(MAX) NOT NULL,
    CreatedAt   DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME()
  );
  CREATE INDEX IX_AssessmentRuns_Tenant_Created
    ON dbo.AssessmentRuns (TenantId, CreatedAt DESC);
END;

-- ── Migration: add FrameworkId column (v2) ──────────────────────────────────
IF NOT EXISTS (
  SELECT * FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.AssessmentRuns') AND name = 'FrameworkId'
)
BEGIN
  ALTER TABLE dbo.AssessmentRuns
    ADD FrameworkId NVARCHAR(64) NULL;
END;

-- ── Migration: add Score column (v2) ────────────────────────────────────────
IF NOT EXISTS (
  SELECT * FROM sys.columns
  WHERE object_id = OBJECT_ID('dbo.AssessmentRuns') AND name = 'Score'
)
BEGIN
  ALTER TABLE dbo.AssessmentRuns
    ADD Score INT NULL;
END;

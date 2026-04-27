import sql from "mssql";

let poolPromise = null;

function getPool() {
  const conn = process.env.AZURE_SQL_CONNECTION_STRING;
  if (!conn) return null;
  if (!poolPromise) {
    poolPromise = sql.connect(conn).catch((e) => {
      poolPromise = null;
      throw e;
    });
  }
  return poolPromise;
}

/**
 * Persist assessment run when SQL is configured; otherwise no-op in-memory id.
 */
export async function saveAssessmentRun(req, payload) {
  const pool = getPool();
  const runId = `run_${Date.now()}`;
  if (!pool) {
    return runId;
  }
  try {
    const p = await pool;
    await p
      .request()
      .input("id", sql.NVarChar(64), runId)
      .input("tenantId", sql.NVarChar(64), req.session.msalAccount.tenantId)
      .input("username", sql.NVarChar(256), req.session.msalAccount.username)
      .input("payload", sql.NVarChar(sql.MAX), JSON.stringify(payload))
      .query(
        `INSERT INTO AssessmentRuns (Id, TenantId, Username, PayloadJson, CreatedAt)
         VALUES (@id, @tenantId, @username, @payload, SYSUTCDATETIME())`
      );
  } catch {
    // Do not fail the API if SQL insert fails
  }
  return runId;
}

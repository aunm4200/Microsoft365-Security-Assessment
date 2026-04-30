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
 * Persist assessment run when SQL is configured; otherwise return an in-memory run ID.
 */
export async function saveAssessmentRun(req, payload) {
  const pool = getPool();
  const runId = `run_${Date.now()}`;
  if (!pool) {
    return runId;
  }
  try {
    const p = await pool;
    const { result, frameworkId } = payload;
    const score = result?.summary?.score ?? null;

    await p
      .request()
      .input("id", sql.NVarChar(64), runId)
      .input("tenantId", sql.NVarChar(64), req.session.msalAccount.tenantId)
      .input("username", sql.NVarChar(256), req.session.msalAccount.username)
      .input("frameworkId", sql.NVarChar(64), frameworkId || null)
      .input("score", sql.Int, score !== null ? Number(score) : null)
      .input("payload", sql.NVarChar(sql.MAX), JSON.stringify(payload))
      .query(
        `INSERT INTO AssessmentRuns (Id, TenantId, Username, FrameworkId, Score, PayloadJson, CreatedAt)
         VALUES (@id, @tenantId, @username, @frameworkId, @score, @payload, SYSUTCDATETIME())`
      );
  } catch (e) {
    // Do not fail the API if SQL insert fails — log for diagnostics
    console.error("[persistence] saveAssessmentRun failed:", e?.message);
  }
  return runId;
}

/**
 * Return the N most recent assessment runs for a given tenant, sorted newest-first.
 * Returns an empty array when SQL is not configured or the query fails.
 *
 * @param {string} tenantId
 * @param {number} [limit=20]
 * @returns {Promise<Array<{id:string, username:string, frameworkId:string|null, score:number|null, createdAt:string}>>}
 */
export async function getReportsByTenant(tenantId, limit = 20) {
  const pool = getPool();
  if (!pool) return [];
  try {
    const p = await pool;
    const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 100);
    const result = await p
      .request()
      .input("tenantId", sql.NVarChar(64), tenantId)
      .input("limit", sql.Int, safeLimit)
      .query(
        `SELECT TOP (@limit)
           Id AS id,
           Username AS username,
           FrameworkId AS frameworkId,
           Score AS score,
           CreatedAt AS createdAt
         FROM AssessmentRuns
         WHERE TenantId = @tenantId
         ORDER BY CreatedAt DESC`
      );
    return result.recordset || [];
  } catch (e) {
    console.error("[persistence] getReportsByTenant failed:", e?.message);
    return [];
  }
}

/**
 * Return a single assessment run by ID, scoped to the caller's tenant.
 * Returns null if not found, not owned by the tenant, or SQL is unavailable.
 *
 * @param {string} runId
 * @param {string} tenantId
 * @returns {Promise<object|null>}
 */
export async function getReportById(runId, tenantId) {
  const pool = getPool();
  if (!pool) return null;
  try {
    const p = await pool;
    const result = await p
      .request()
      .input("id", sql.NVarChar(64), runId)
      .input("tenantId", sql.NVarChar(64), tenantId)
      .query(
        `SELECT Id AS id,
                Username AS username,
                FrameworkId AS frameworkId,
                Score AS score,
                PayloadJson AS payloadJson,
                CreatedAt AS createdAt
         FROM AssessmentRuns
         WHERE Id = @id AND TenantId = @tenantId`
      );
    const row = result.recordset?.[0];
    if (!row) return null;
    const parsed = JSON.parse(row.payloadJson || "{}");
    return { id: row.id, username: row.username, frameworkId: row.frameworkId, score: row.score, createdAt: row.createdAt, ...parsed };
  } catch (e) {
    console.error("[persistence] getReportById failed:", e?.message);
    return null;
  }
}

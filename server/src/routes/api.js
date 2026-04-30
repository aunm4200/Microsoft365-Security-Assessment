import { Router } from "express";
import rateLimit from "express-rate-limit";
import { getGraphClientForRequest } from "../graph/graphClient.js";
import {
  collectSecuritySignals,
  ASSESSMENT_BUILD_PHASE,
  COLLECTION_PHASES,
  TOTAL_ASSESSMENT_STEPS,
} from "../services/graphSignals.js";
import { runAssessment, listFrameworkOptions } from "../assessment/engine.js";
import { saveAssessmentRun, getReportsByTenant, getReportById } from "../services/persistence.js";
import { exportReportToBlob } from "../services/blobExport.js";

export const apiRouter = Router();

// ── Rate limiters ────────────────────────────────────────────────────────────

/** General API limiter: 100 req / 15 min per IP */
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});

/** Heavier limit for assessment runs: 10 / 15 min per IP */
const assessmentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Assessment rate limit exceeded. Please wait before running again." },
});

apiRouter.use(generalLimiter);

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Valid framework IDs (kept in sync with frameworkCatalog). */
function getValidFrameworkIds() {
  const catalog = listFrameworkOptions();
  return new Set((catalog?.options || []).map((f) => f.id));
}

/** Normalise and validate an incoming frameworkId query/body param. */
function sanitiseFrameworkId(raw) {
  if (!raw || typeof raw !== "string") return undefined;
  const id = raw.trim().toLowerCase().slice(0, 64);
  return getValidFrameworkIds().has(id) ? id : undefined;
}

/** Public: framework catalog for home & dashboard. */
apiRouter.get("/frameworks", (_req, res) => {
  res.json(listFrameworkOptions());
});

function buildMockSignals() {
  return {
    authenticated: false,
    collectedAt: new Date().toISOString(),
    organization: { value: [{ id: "demo-tenant", displayName: "Demo Tenant" }] },
    secureScore: { value: [{ currentScore: 46, maxScore: 100 }] },
    secureScoreProfiles: { value: [] },
    conditionalAccessPolicies: {
      value: [
        {
          id: "ca-1",
          displayName: "Require MFA for all users",
          conditions: { users: { includeUsers: ["All"] } },
        },
      ],
    },
    directoryRoles: {
      value: [
        {
          displayName: "Global Administrator",
          members: [{ id: "u1", displayName: "admin1@contoso.com" }, { id: "u2", displayName: "admin2@contoso.com" }],
        },
      ],
    },
    riskyUsers: {
      value: [
        { id: "r1", riskState: "atRisk" },
        { id: "r2", riskState: "dismissed" },
      ],
    },
    authorizationPolicy: {
      value: [
        {
          id: "authorizationPolicy",
          guestUserRoleId: "10dae51f-b6af-4016-8d66-8c2a99b929b3",
          permissionGrantPoliciesAssigned: ["ManagePermissionGrantsForSelf.microsoft-user-default-low"],
          defaultUserRolePermissions: {
            allowedToCreateApps: false,
            allowedToCreateSecurityGroups: true,
            allowedToCreateTenants: false,
          },
        },
      ],
    },
    adminConsentRequestPolicy: { isEnabled: true },
    authenticationMethodsPolicy: {
      authenticationMethodConfigurations: [
        { id: "MicrosoftAuthenticator", state: "enabled" },
        { id: "Fido2", state: "enabled" },
        { id: "Sms", state: "disabled" },
      ],
    },
    identitySecurityDefaults: { isEnabled: false },
    errors: [],
  };
}

/** Public: no-auth mock assessment for UI testing. */
apiRouter.get("/assessment/mock", (req, res) => {
  const frameworkId = sanitiseFrameworkId(req.query.framework);
  const signals = buildMockSignals();
  const result = runAssessment(signals, frameworkId);
  res.json({
    runId: `mock_${Date.now()}`,
    mock: true,
    ...result,
  });
});

function requireSession(req, res, next) {
  if (!req.session?.msalAccount) {
    return res.status(401).json({ error: "Not signed in" });
  }
  next();
}

apiRouter.get("/me", requireSession, async (req, res) => {
  res.json({
    username: req.session.msalAccount.username,
    name: req.session.msalAccount.name,
    tenantId: req.session.msalAccount.tenantId,
  });
});

function sse(res, event) {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

apiRouter.post("/assessment/run", requireSession, assessmentLimiter, async (req, res) => {
  const stream = req.query.stream === "1" || req.get("Accept") === "text/event-stream";
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const frameworkId = sanitiseFrameworkId(body.frameworkId || req.query.framework);

  const client = await getGraphClientForRequest(req);

  if (stream) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (res.flushHeaders) res.flushHeaders();

    try {
      sse(res, { type: "start", message: "Starting assessment", total: TOTAL_ASSESSMENT_STEPS });
      const signals = await collectSecuritySignals(client, {
        totalSteps: TOTAL_ASSESSMENT_STEPS,
        onPhase: async ({ phase, step, stepCount, index }) => {
          sse(res, {
            type: "phase",
            id: phase.id,
            label: phase.label,
            current: step,
            total: stepCount,
            collectionIndex: index,
            message: `Collecting: ${phase.label}`,
          });
        },
      });
      const buildStep = COLLECTION_PHASES.length + 1;
      sse(res, {
        type: "phase",
        id: ASSESSMENT_BUILD_PHASE.id,
        label: ASSESSMENT_BUILD_PHASE.label,
        current: buildStep,
        total: TOTAL_ASSESSMENT_STEPS,
        message: ASSESSMENT_BUILD_PHASE.label,
      });
      const result = runAssessment(signals, frameworkId);
      const runId = await saveAssessmentRun(req, { signals, result, frameworkId: result?.framework?.id });
      const payload = { runId, ...result };
      sse(res, {
        type: "complete",
        message: "Completed",
        current: TOTAL_ASSESSMENT_STEPS,
        total: TOTAL_ASSESSMENT_STEPS,
        result: payload,
      });
      res.end();
    } catch (e) {
      sse(res, { type: "error", message: e?.message || "Assessment failed" });
      res.end();
    }
    return;
  }

  const signals = await collectSecuritySignals(client);
  const result = runAssessment(signals, frameworkId);
  const runId = await saveAssessmentRun(req, { signals, result, frameworkId: result?.framework?.id });
  res.json({ runId, ...result });
});

apiRouter.get("/assessment/latest", requireSession, async (req, res) => {
  const client = await getGraphClientForRequest(req);
  const signals = await collectSecuritySignals(client);
  const result = runAssessment(signals, sanitiseFrameworkId(req.query.framework));
  res.json(result);
});

apiRouter.get("/assessment/phases", requireSession, (_req, res) => {
  res.json({
    steps: [...COLLECTION_PHASES.map((p) => p.label), ASSESSMENT_BUILD_PHASE.label],
    total: TOTAL_ASSESSMENT_STEPS,
  });
});

apiRouter.post("/assessment/:runId/export", requireSession, async (req, res) => {
  const url = await exportReportToBlob(req.params.runId, { note: "Wire payload from SQL in production" });
  if (!url) {
    return res.status(503).json({ error: "Blob export not configured" });
  }
  res.json({ downloadUrl: url });
});

// ── Tenant-scoped report history ─────────────────────────────────────────────

/**
 * GET /api/reports
 * Returns the N most recent assessment runs for the caller's tenant.
 * Both users of the same tenant see each other's runs (shared history).
 */
apiRouter.get("/reports", requireSession, async (req, res) => {
  const tenantId = req.session.msalAccount.tenantId;
  const limit = Math.min(Number(req.query.limit) || 20, 50);
  const reports = await getReportsByTenant(tenantId, limit);
  res.json({ reports });
});

/**
 * GET /api/reports/:runId
 * Returns full payload for a single run, scoped to the caller's tenant.
 */
apiRouter.get("/reports/:runId", requireSession, async (req, res) => {
  const tenantId = req.session.msalAccount.tenantId;
  const runId = String(req.params.runId || "").slice(0, 64);
  const report = await getReportById(runId, tenantId);
  if (!report) {
    return res.status(404).json({ error: "Report not found" });
  }
  res.json(report);
});

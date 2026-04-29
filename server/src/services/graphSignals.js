/**
 * Read-only Microsoft Graph calls used as inputs for the assessment engine.
 * All methods are best-effort: missing permissions return null for that slice.
 */

/**
 * @typedef {{
 *  authenticated: boolean
 *  error?: string
 *  collectedAt?: string
 *  organization?: import('@microsoft/microsoft-graph-client').User | null
 *  secureScore?: import('@microsoft/microsoft-graph-client').User | null
 *  secureScoreProfiles?: import('@microsoft/microsoft-graph-client').User | null
 *  conditionalAccessPolicies?: import('@microsoft/microsoft-graph-client').User | null
 *  directoryRoles?: import('@microsoft/microsoft-graph-client').User | null
 *  riskyUsers?: import('@microsoft/microsoft-graph-client').User | null
 *  errors: Array<{ label: string, message: string }>
 * }} SecuritySignals
 */

export const COLLECTION_PHASES = [
  { id: "connect", label: "Connect to Microsoft Graph" },
  { id: "organization", label: "Read tenant and organization" },
  { id: "secureScore", label: "Pull Microsoft Secure Score" },
  { id: "controlProfiles", label: "Load Secure Score control profiles" },
  { id: "conditionalAccess", label: "Enumerate Conditional Access policies" },
  { id: "directoryRoles", label: "Expand privileged directory roles" },
  { id: "identityRisk", label: "Sample Identity Protection risky users" },
  { id: "policySignals", label: "Read identity, consent, and security policies" },
];

/** Shown as the last step after data collection. */
export const ASSESSMENT_BUILD_PHASE = {
  id: "analyze",
  label: "Map frameworks, run checks, and prepare results",
};

export const TOTAL_ASSESSMENT_STEPS = COLLECTION_PHASES.length + 1;

/**
 * @param {import("@microsoft/microsoft-graph-client").Client | null} client
 * @param {{ onPhase: (e: { phase: typeof COLLECTION_PHASES[0], index: number, total: number, step: number, stepCount: number }) => void | Promise<void>, totalSteps?: number }} [options]
 * @returns {Promise<import("./graphSignals.js").SecuritySignals extends infer T ? T : any>}
 */
export async function collectSecuritySignals(client, options) {
  const onPhase = options?.onPhase;
  const stepCount = options?.totalSteps || COLLECTION_PHASES.length;
  if (!client) {
    return { authenticated: false, error: "No Graph client", errors: [] };
  }

  const signals = {
    authenticated: true,
    collectedAt: new Date().toISOString(),
    secureScore: null,
    secureScoreProfiles: null,
    conditionalAccessPolicies: null,
    directoryRoles: null,
    riskyUsers: null,
    organization: null,
    authorizationPolicy: null,
    adminConsentRequestPolicy: null,
    authenticationMethodsPolicy: null,
    identitySecurityDefaults: null,
    errors: [],
  };

  const phaseTotal = COLLECTION_PHASES.length;
  let index = 0;
  const emit = async (id) => {
    const p = COLLECTION_PHASES.find((x) => x.id === id) || { id, label: id };
    if (onPhase) await onPhase({ phase: p, index, total: phaseTotal, step: index + 1, stepCount });
    index += 1;
  };

  async function safe(label, fn) {
    try {
      return await fn();
    } catch (e) {
      signals.errors.push({ label, message: e?.message || String(e) });
      return null;
    }
  }

  await emit("connect");

  await emit("organization");
  signals.organization = await safe("organization", () => client.api("/organization").select("id,displayName").get());

  await emit("secureScore");
  signals.secureScore = await safe("secureScore", () => client.api("/security/secureScores?$top=1").get());

  await emit("controlProfiles");
  signals.secureScoreProfiles = await safe("secureScoreProfiles", () =>
    client.api("/security/secureScoreControlProfiles?$top=200").get()
  );

  await emit("conditionalAccess");
  signals.conditionalAccessPolicies = await safe("conditionalAccessPolicies", () =>
    client.api("/identity/conditionalAccess/policies").get()
  );

  await emit("directoryRoles");
  signals.directoryRoles = await safe("directoryRoles", () =>
    client.api("/directoryRoles").expand("members($select=id,displayName,userPrincipalName)").get()
  );

  await emit("identityRisk");
  signals.riskyUsers = await safe("riskyUsers", () =>
    client.api("/identityProtection/riskyUsers?$top=50").get()
  );

  await emit("policySignals");
  signals.authorizationPolicy = await safe("authorizationPolicy", () =>
    client.api("/policies/authorizationPolicy").get()
  );
  signals.adminConsentRequestPolicy = await safe("adminConsentRequestPolicy", () =>
    client.api("/policies/adminConsentRequestPolicy").get()
  );
  signals.authenticationMethodsPolicy = await safe("authenticationMethodsPolicy", () =>
    client.api("/policies/authenticationMethodsPolicy").get()
  );
  signals.identitySecurityDefaults = await safe("identitySecurityDefaults", () =>
    client.api("/policies/identitySecurityDefaultsEnforcementPolicy").get()
  );

  return signals;
}

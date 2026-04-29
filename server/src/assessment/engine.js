import { frameworkCatalog as def } from "./frameworkCatalog.js";

/**
 * @param {"pass"|"fail"|"partial"|"skipped"|"not_tested"} outcome
 */
function statusLabel(outcome) {
  if (outcome === "pass") return "Pass";
  if (outcome === "fail") return "Fail";
  if (outcome === "partial") return "Partial";
  if (outcome === "not_tested") return "Not tested";
  return "Skipped";
}

function concreteRequirement(testId) {
  const map = {
    "tenant-visibility":
      "Tenant inventory and organizational security scope must be visible and reviewable in an authoritative source.",
    "ca-baseline":
      "At least one enforceable Conditional Access baseline policy must be present and enabled.",
    "mfa-all-users":
      "MFA must be enforced for all users through Conditional Access (with tightly controlled break-glass exclusions).",
    "mfa-admins":
      "MFA must be enforced for all privileged administrator sign-ins.",
    "global-admin-limit":
      "Global Administrator assignment must be limited to a small set (target: no more than 4 permanent Global Administrators).",
    "ca-legacy-block":
      "Legacy authentication must be blocked to prevent bypass of modern authentication controls.",
    "privileged-exposure":
      "Privileged role assignments must be minimized, reviewed, and controlled through least-privilege/JIT practices.",
    "idp-risky-users":
      "Risky users and identity risk signals must be triaged and remediated within defined SLA.",
    "secure-score-floor":
      "Security posture must be periodically measured and improved using a tracked remediation backlog.",
    "ab-risk-ca-policies":
      "Identity Protection risk signals must drive automated response via Conditional Access (user risk / sign-in risk conditions).",
    "ab-location-ca-policies":
      "Conditional Access must be able to enforce geographic or named-location restrictions where required by policy.",
    "ab-session-ca-heuristic":
      "Privileged or sensitive sessions should use Conditional Access session constraints (sign-in frequency, persistent browser, authentication strength).",
  };
  return map[testId] || null;
}

function concreteHowTo(testId) {
  const map = {
    "tenant-visibility":
      "Maintain tenant inventory and security scope artifacts; ensure read permissions and evidence exports are available for audit.",
    "ca-baseline":
      "Create and enable baseline CA policies (all apps/users scope with staged rollout), document exceptions, and test before enforcement.",
    "mfa-all-users":
      "Create a CA policy targeting All users and All cloud apps with MFA required; keep break-glass exclusions minimal and monitored.",
    "mfa-admins":
      "Create a dedicated CA policy for privileged role assignments requiring MFA and stronger session controls.",
    "global-admin-limit":
      "Reduce permanent Global Admins to 4 or fewer, move admins to least-privilege roles, and use PIM for JIT elevation.",
    "ca-legacy-block":
      "Create CA policy to block legacy client protocols and disable basic authentication where supported.",
    "privileged-exposure":
      "Run periodic access reviews for privileged roles; remove stale assignments and enforce approval-based elevation.",
    "idp-risky-users":
      "Enable risk-based policies, triage risky users daily, and integrate alerts into incident response workflow.",
    "secure-score-floor":
      "Track Secure Score recommendations as remediation tasks with owners and due dates; review trend monthly.",
    "ab-risk-ca-policies":
      "Enable Entra ID Protection plans as licensed; create CA policies referencing sign-in risk and/or user risk levels, or equivalent risk-based access enforcement.",
    "ab-location-ca-policies":
      "Define named locations for trusted sites/countries; scope CA policies with include/exclude location conditions.",
    "ab-session-ca-heuristic":
      "Configure CA session controls for admin workloads (re-auth cadence, token binding); review policies periodically.",
  };
  return map[testId] || null;
}

/**
 * @param {import('../services/graphSignals.js').SecuritySignals} signals
 * @param {string} testId
 * @returns {{ outcome: "pass"|"fail"|"partial"|"skipped"|"not_tested", currentState: string, extraRemediation: string }}
 */
export function evaluateTestResult(signals, testId) {
  const errorsByLabel = new Set((signals?.errors || []).map((e) => e.label));
  const orgs = signals?.organization?.value;
  const orgName = orgs?.[0]?.displayName;
  const caPolicies = signals?.conditionalAccessPolicies?.value || [];
  const hasCa = caPolicies.length > 0;
  const legacyBlock = caPolicies.some((p) => {
    const name = (p.displayName || "").toLowerCase();
    const c = JSON.stringify(p.conditions || {}).toLowerCase();
    return name.includes("legacy") || c.includes("legacy");
  });
  const roles = signals?.directoryRoles?.value || [];
  const highRoleCount = roles.reduce((n, r) => {
    const name = (r?.displayName || "").toLowerCase();
    if (name.includes("global administrator") || name.includes("privileged role administrator")) {
      return n + (r.members?.length || 0);
    }
    return n;
  }, 0);
  const risky = signals?.riskyUsers?.value || [];
  const activeRisky = risky.filter(
    (u) => u.riskState && u.riskState !== "dismissed" && u.riskState !== "confirmedSafe"
  );
  const secureScores = signals?.secureScore?.value || [];
  const current = secureScores[0];
  const scorePct =
    current?.currentScore != null && current?.maxScore != null
      ? (current.currentScore / current.maxScore) * 100
      : null;
  const hasMfaWord = (text) => text.includes("mfa") || text.includes("multifactor");
  const mfaAllUsersPolicy = caPolicies.some((p) => {
    const dump = JSON.stringify(p).toLowerCase();
    const includeUsers = p?.conditions?.users?.includeUsers || [];
    const allUsers = includeUsers.includes("All") || dump.includes("all users");
    const hasMfa = hasMfaWord(dump) || (p?.grantControls?.builtInControls || []).map((x) => String(x).toLowerCase()).includes("mfa");
    return allUsers && hasMfa;
  });
  const mfaAdminPolicy = caPolicies.some((p) => {
    const dump = JSON.stringify(p).toLowerCase();
    const includeRoles = p?.conditions?.users?.includeRoles || [];
    const roleTargeted = Array.isArray(includeRoles) && includeRoles.length > 0;
    const adminByName = (p?.displayName || "").toLowerCase().includes("admin");
    const hasMfa = hasMfaWord(dump) || (p?.grantControls?.builtInControls || []).map((x) => String(x).toLowerCase()).includes("mfa");
    return hasMfa && (roleTargeted || adminByName);
  });
  const globalAdminRole = roles.find((r) => (r?.displayName || "").toLowerCase().includes("global administrator"));
  const globalAdminCount = globalAdminRole?.members?.length || 0;

  const caPolicyHasRiskLevels = (p) => {
    const c = p?.conditions || {};
    const sr = c.signInRiskLevels;
    const ur = c.userRiskLevels;
    return (Array.isArray(sr) && sr.length > 0) || (Array.isArray(ur) && ur.length > 0);
  };
  const caPolicyHasNamedLocationScope = (p) => {
    const loc = p?.conditions?.locations;
    if (!loc) return false;
    const inc = loc.includeLocations || [];
    const exc = loc.excludeLocations || [];
    if (exc.length > 0) return true;
    if (inc.length === 0) return false;
    if (inc.length === 1 && String(inc[0]).toLowerCase() === "all") return false;
    return true;
  };
  const caPolicyHasSessionHeuristic = (p) => {
    if (p?.sessionControls) return true;
    const gc = p?.grantControls;
    if (gc?.sessionControls) return true;
    const blob = JSON.stringify(p || {}).toLowerCase();
    if (blob.includes("signinfrequency")) return true;
    if (blob.includes("persistentbrowser")) return true;
    const name = (p?.displayName || "").toLowerCase();
    return name.includes("session");
  };

  let outcome = "not_tested";
  let currentState = "";
  let extraRemediation = "";

  if (!testId || testId === "not_tested") {
    outcome = "partial";
    currentState =
      "Current state: mapped to policy/process evidence check. Automated technical assertion is not explicit for this specific control; verify governance evidence and control owner attestation.";
  } else if (testId === "tenant-visibility") {
    if (errorsByLabel.has("organization") || !orgs?.length) {
      outcome = "fail";
      currentState =
        "Current state: could not read organization (missing permission, network error, or throttling). " +
        (errorsByLabel.has("organization")
          ? "Check Graph API errors for the organization call."
          : "No organization rows returned.");
    } else {
      outcome = "pass";
      currentState = `Current state: tenant is visible — "${orgName || "Unknown"}" (directory read is working for this run).`;
    }
  } else if (testId === "ca-baseline") {
    if (errorsByLabel.has("conditionalAccessPolicies")) {
      outcome = "skipped";
      currentState = "Current state: Conditional Access could not be read. Grant Policy.Read.All (or equivalent) and re-run.";
    } else if (!hasCa) {
      outcome = "fail";
      currentState =
        "Current state: 0 CA policies were returned. Either none exist, or a subset was returned without policies (confirm tenant).";
      extraRemediation = "Before assuming zero coverage, confirm with Entra that policies exist and the signed-in app has read rights.";
    } else {
      outcome = "pass";
      currentState = `Current state: ${caPolicies.length} CA polic${caPolicies.length === 1 ? "y" : "ies"} are visible.`;
    }
  } else if (testId === "mfa-all-users") {
    if (errorsByLabel.has("conditionalAccessPolicies")) {
      outcome = "skipped";
      currentState = "Current state: cannot evaluate MFA-for-all-users because Conditional Access policies could not be read.";
    } else if (mfaAllUsersPolicy) {
      outcome = "pass";
      currentState = "Current state: at least one Conditional Access policy appears to require MFA for all users.";
    } else {
      outcome = "fail";
      currentState =
        "Current state: no policy was found that clearly requires MFA for all users. Requirement not met.";
      extraRemediation =
        "Create/enable a CA policy targeting All users and All cloud apps with MFA grant control, then validate exclusions are tightly controlled.";
    }
  } else if (testId === "mfa-admins") {
    if (errorsByLabel.has("conditionalAccessPolicies")) {
      outcome = "skipped";
      currentState = "Current state: cannot evaluate MFA-for-admins because Conditional Access policies could not be read.";
    } else if (mfaAdminPolicy) {
      outcome = "pass";
      currentState = "Current state: at least one Conditional Access policy appears to enforce MFA for admin-role sign-ins.";
    } else {
      outcome = "fail";
      currentState = "Current state: no policy was found that clearly enforces MFA for administrators.";
      extraRemediation =
        "Create a dedicated CA policy for privileged roles (Global Admin and other high-impact roles) with MFA required.";
    }
  } else if (testId === "global-admin-limit") {
    if (errorsByLabel.has("directoryRoles")) {
      outcome = "skipped";
      currentState = "Current state: could not read directory roles, so Global Administrator count could not be validated.";
    } else if (globalAdminCount <= 4) {
      outcome = "pass";
      currentState = `Current state: Global Administrator count is ${globalAdminCount} (requirement: <= 4).`;
    } else {
      const reduceBy = globalAdminCount - 4;
      outcome = "fail";
      currentState = `Current state: Global Administrator count is ${globalAdminCount}. Requirement is <= 4, so reduce by ${reduceBy}.`;
      extraRemediation =
        "Remove permanent Global Administrator assignments, move day-to-day admins to lower roles, and adopt PIM just-in-time elevation.";
    }
  } else if (testId === "ca-legacy-block") {
    if (errorsByLabel.has("conditionalAccessPolicies") || !hasCa) {
      outcome = "skipped";
      currentState = "Current state: cannot assess legacy block without readable CA policies (see CA baseline test).";
    } else if (legacyBlock) {
      outcome = "pass";
      currentState = "Current state: at least one policy references 'legacy' in the display name or conditions (heuristic check).";
    } else {
      outcome = "partial";
      currentState =
        "Current state: no obvious 'legacy' block was detected in policy display names/conditions. Manual review is still required—rules may be named differently.";
    }
  } else if (testId === "privileged-exposure") {
    if (errorsByLabel.has("directoryRoles")) {
      outcome = "skipped";
      currentState = "Current state: could not read directory roles (e.g. Directory.Read.All or sufficient scope not granted).";
    } else {
      outcome = highRoleCount > 0 ? "partial" : "pass";
      const memberSample = roles
        .filter((r) => (r.displayName || "").toLowerCase().includes("global") || (r.displayName || "").toLowerCase().includes("privileged role"))
        .map((r) => `${r.displayName}: ${r.members?.length || 0}`)
        .slice(0, 3)
        .join("; ");
      currentState =
        "Current state: " +
        (highRoleCount > 0
          ? `heuristic: ~${highRoleCount} members across Global Admin / Privileged Role Admin (expanded) role assignments. ${memberSample ? "Sample: " + memberSample + ". " : ""}Reduce standing access where possible.`
          : "no Global or Privileged Role Admin membership counts were expanded in the slice returned, or count is 0. Validate in Entra Privileged Access.");
    }
  } else if (testId === "idp-risky-users") {
    if (errorsByLabel.has("riskyUsers")) {
      outcome = "skipped";
      currentState = "Current state: Identity Protection risky users are not available (e.g. IdentityRiskyUser.Read or premium/license constraints).";
    } else {
      if (activeRisky.length === 0) {
        outcome = "pass";
        currentState = "Current state: no high-priority 'active' risky user rows in the current sample (dismissed/safe or empty list).";
      } else if (activeRisky.length <= 5) {
        outcome = "partial";
        currentState = `Current state: ${activeRisky.length} user(s) with risk not dismissed/confirmed safe — follow up in Entra ID Protection.`;
      } else {
        outcome = "fail";
        currentState = `Current state: ${activeRisky.length} user(s) need triage; prioritize high-risk sign-ins.`;
      }
    }
  } else if (testId === "secure-score-floor") {
    if (errorsByLabel.has("secureScore") || scorePct == null) {
      outcome = "skipped";
      currentState = "Current state: Secure Score is unavailable for this app sign-in (missing SecurityEvents/Reports/Secure Score read scope, or not licensed).";
    } else if (scorePct >= 50) {
      outcome = "pass";
      currentState = `Current state: overall Secure Score ratio is ${scorePct.toFixed(1)}% of maximum for this check (heuristic target ≥50%).`;
    } else {
      outcome = "fail";
      currentState = `Current state: overall Secure Score ratio is ${scorePct.toFixed(1)}% of maximum (below heuristic 50% line). Plan remediation from Secure Score recommendations.`;
    }
  } else if (testId === "ab-risk-ca-policies") {
    if (errorsByLabel.has("conditionalAccessPolicies")) {
      outcome = "skipped";
      currentState = "Current state: cannot evaluate risk-based CA because Conditional Access policies could not be read.";
    } else if (!hasCa) {
      outcome = "fail";
      currentState = "Current state: no readable CA policies — cannot confirm sign-in/user risk conditions.";
    } else if (caPolicies.some(caPolicyHasRiskLevels)) {
      outcome = "pass";
      currentState =
        "Current state: at least one CA policy includes sign-in risk and/or user risk level conditions (Identity Protection integration).";
    } else {
      outcome = "fail";
      currentState =
        "Current state: no CA policy references sign-in risk or user risk levels. Enable risk-based policies where licensed.";
      extraRemediation =
        "Entra ID P2 may be required. Add CA policies with conditions.signInRiskLevels / userRiskLevels or equivalent risk-based access.";
    }
  } else if (testId === "ab-location-ca-policies") {
    if (errorsByLabel.has("conditionalAccessPolicies")) {
      outcome = "skipped";
      currentState = "Current state: cannot evaluate geo/named-location CA without readable Conditional Access policies.";
    } else if (!hasCa) {
      outcome = "fail";
      currentState = "Current state: no CA policies returned.";
    } else if (caPolicies.some(caPolicyHasNamedLocationScope)) {
      outcome = "pass";
      currentState =
        "Current state: at least one CA policy scopes locations beyond “All” only (named locations / exclusions present).";
    } else {
      outcome = "fail";
      currentState =
        "Current state: no obvious geo/named-location scoping found in CA policies. Consider named locations for allow/deny regions.";
    }
  } else if (testId === "ab-session-ca-heuristic") {
    if (errorsByLabel.has("conditionalAccessPolicies")) {
      outcome = "skipped";
      currentState = "Current state: cannot evaluate session controls without readable Conditional Access policies.";
    } else if (!hasCa) {
      outcome = "partial";
      currentState = "Current state: no CA policies — session constraints cannot be inferred.";
    } else if (caPolicies.some(caPolicyHasSessionHeuristic)) {
      outcome = "partial";
      currentState =
        "Current state: session-related settings detected in at least one CA policy (sign-in frequency, persistent browser, or ‘session’ naming). Review for admin workloads.";
    } else {
      outcome = "partial";
      currentState =
        "Current state: no session-control heuristic match in CA policies (controls may exist under different naming). Manual review recommended.";
    }
  } else {
    outcome = "partial";
    currentState = "Current state: mapped to governance/process review. No direct technical assertion is currently defined for this exact control.";
  }

  return { outcome, currentState, extraRemediation };
}

/**
 * @param {string} [frameworkId]
 */
function resolveFrameworkId(frameworkId) {
  const id = (frameworkId || def.defaultFramework || "nist-csf").toLowerCase().trim();
  const has = def.controlsByFramework && Object.prototype.hasOwnProperty.call(def.controlsByFramework, id);
  return has ? id : (def.defaultFramework || "nist-csf");
}

/**
 * @param {import('../services/graphSignals.js').SecuritySignals} signals
 * @param {string} [frameworkId]
 */
export function runAssessment(signals, frameworkId) {
  const fwId = resolveFrameworkId(frameworkId);
  const pack = def.controlsByFramework[fwId] || def.controlsByFramework[def.defaultFramework] || [];
  const meta = def.frameworkOptions.find((f) => f.id === fwId) || { name: fwId, shortName: fwId };

  const orgs = signals?.organization?.value;
  const orgName = orgs?.[0]?.displayName;
  const rows = [];

  for (const c of pack) {
    const testId = c.testId;
    const { outcome, currentState, extraRemediation } = evaluateTestResult(signals, testId);
    const cat = def.testCatalog[testId] || {};
    const concreteReq = concreteRequirement(testId);
    const requirement =
      typeof c.requirement === "string" && c.requirement.startsWith("Implement ")
        ? (concreteReq || c.requirement)
        : c.requirement;
    const concreteFix = concreteHowTo(testId);
    const baseHowTo =
      typeof c.howToAchieve === "string" && c.howToAchieve.startsWith("Define control objective")
        ? (concreteFix || c.howToAchieve)
        : (concreteFix || c.howToAchieve);
    const howTo = baseHowTo + (extraRemediation ? " " + extraRemediation : "");

    rows.push({
      controlRef: c.controlRef,
      testId,
      maesterId: c.maesterId || cat.maesterId || "—",
      requirement,
      howToAchieve: howTo,
      currentState,
      outcome,
      statusLabel: statusLabel(outcome),
    });
  }

  const scored = rows.filter((r) => r.outcome !== "skipped" && r.outcome !== "not_tested");
  const part =
    scored.length > 0
      ? (scored.reduce((sum, r) => {
          if (r.outcome === "pass") return sum + 1;
          if (r.outcome === "partial") return sum + 0.65;
          if (r.outcome === "fail") return sum;
          return sum;
        }, 0) /
          scored.length) *
        100
      : 0;
  const score = Math.max(0, Math.min(100, Math.round(part)));

  return {
    framework: {
      id: fwId,
      name: meta.name,
      shortName: meta.shortName,
      description: meta.description,
    },
    summary: {
      score,
      generatedAt: new Date().toISOString(),
      orgName: orgName || null,
      tenantVisible: Array.isArray(orgs) && orgs.length > 0,
      counts: {
        pass: rows.filter((r) => r.outcome === "pass").length,
        fail: rows.filter((r) => r.outcome === "fail").length,
        partial: rows.filter((r) => r.outcome === "partial").length,
        skipped: rows.filter((r) => r.outcome === "skipped").length,
        not_tested: rows.filter((r) => r.outcome === "not_tested").length,
      },
      totalControls: rows.length,
    },
    tests: rows,
    rawSignalErrors: signals?.errors || [],
  };
}

export function listFrameworkOptions() {
  return {
    defaultFramework: def.defaultFramework,
    options: def.frameworkOptions,
  };
}

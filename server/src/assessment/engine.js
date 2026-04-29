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
    "cis-user-consent":
      "User consent to third-party applications must be disabled or restricted to admin-approved low-risk apps only.",
    "cis-admin-consent-workflow":
      "An admin consent request workflow must be enabled so users can request access to apps without broad self-consent.",
    "cis-guest-access":
      "Guest user access permissions must be restricted so guests cannot enumerate directory objects beyond their own.",
    "cis-user-app-restriction":
      "Non-admin users must be restricted from registering applications in the tenant (allowedToCreateApps = false).",
    "cis-tenant-creation":
      "Non-admin users must be restricted from creating new Azure AD / Entra tenants (allowedToCreateTenants = false).",
    "cis-dkim":
      "DKIM signing must be enabled for all Exchange Online sending domains to prevent spoofing and ensure mail authenticity.",
    "cis-audit-log":
      "Microsoft 365 unified audit log search must be enabled for security monitoring, forensics, and compliance investigations.",
    "cis-security-defaults":
      "Security defaults or Conditional Access policies must enforce baseline identity protection for all sign-ins.",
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
    "cis-user-consent":
      "Go to Entra ID → Enterprise applications → Consent and permissions → User consent settings. Set to 'Do not allow user consent' (CIS L2) or 'Allow user consent for apps from verified publishers for selected permissions' (CIS L1 minimum).",
    "cis-admin-consent-workflow":
      "Go to Entra ID → Enterprise applications → Consent and permissions → Admin consent requests → enable the workflow and assign reviewers so blocked requests can be reviewed rather than silently denied.",
    "cis-guest-access":
      "Go to Entra ID → External Identities → External collaboration settings → Guest user access restrictions. Set to 'Guest users have limited access to properties and memberships of directory objects' or more restrictive.",
    "cis-user-app-restriction":
      "Go to Entra ID → User settings → App registrations. Set 'Users can register applications' to No. For exceptions, use a delegated application registration group.",
    "cis-tenant-creation":
      "Go to Entra ID → User settings → Restrict non-admin users from creating tenants. Set to Yes to prevent data exfiltration via rogue tenants.",
    "cis-dkim":
      "Go to Microsoft 365 Defender → Email & Collaboration → Policies & rules → Threat policies → DKIM. Enable signing for each verified domain and rotate selector keys annually.",
    "cis-audit-log":
      "Verify audit log search is enabled in Microsoft Purview compliance portal → Audit → Start recording. Retain logs for at least 90 days (1 year recommended). Enable mailbox auditing for all users.",
    "cis-security-defaults":
      "If using Conditional Access (recommended): ensure security defaults are OFF (they are mutually exclusive). If not using CA: enable security defaults in Entra ID → Properties → Manage security defaults.",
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
  } else if (testId === "cis-user-consent") {
    const rawPolicy = signals?.authorizationPolicy;
    const policy = Array.isArray(rawPolicy?.value) ? rawPolicy.value[0] : rawPolicy;
    if (!policy) {
      outcome = "skipped";
      currentState = "Current state: authorization policy could not be read (Policy.Read.All required).";
    } else {
      const grantPolicies = policy.permissionGrantPoliciesAssigned || [];
      const hasLegacy = grantPolicies.some((p) => String(p).toLowerCase().includes("legacy"));
      const hasLow = grantPolicies.some((p) => String(p).toLowerCase().includes("low"));
      if (grantPolicies.length === 0) {
        outcome = "pass";
        currentState = "Current state: user consent to apps is fully disabled — no permission grant policies are assigned.";
      } else if (hasLegacy) {
        outcome = "fail";
        currentState = `Current state: users can consent to all apps (legacy grant policy active: ${grantPolicies.join(", ")}). CIS requires this be restricted or disabled.`;
        extraRemediation = "Remove or replace microsoft-user-default-legacy with a more restrictive policy or disable user consent entirely.";
      } else if (hasLow) {
        outcome = "partial";
        currentState = `Current state: users can consent to low-risk verified apps only (${grantPolicies.join(", ")}). CIS L2 recommends fully disabling user consent.`;
      } else {
        outcome = "partial";
        currentState = `Current state: custom consent policies assigned (${grantPolicies.join(", ")}). Review whether user consent is appropriately restricted per your risk policy.`;
      }
    }
  } else if (testId === "cis-admin-consent-workflow") {
    const policy = signals?.adminConsentRequestPolicy;
    if (!policy) {
      outcome = "skipped";
      currentState = "Current state: admin consent request policy could not be read (Policy.Read.All required).";
    } else if (policy.isEnabled === true) {
      outcome = "pass";
      currentState = "Current state: admin consent request workflow is enabled — users can request admin approval for restricted apps.";
    } else {
      outcome = "fail";
      currentState = "Current state: admin consent request workflow is disabled. Blocked app requests give users no recourse — enable so requests can be reviewed.";
    }
  } else if (testId === "cis-guest-access") {
    const rawPolicy = signals?.authorizationPolicy;
    const policy = Array.isArray(rawPolicy?.value) ? rawPolicy.value[0] : rawPolicy;
    if (!policy) {
      outcome = "skipped";
      currentState = "Current state: authorization policy could not be read.";
    } else {
      const guestRoleId = policy.guestUserRoleId;
      const RESTRICTED_GUEST = "2af84b1e-32c8-42b7-82bc-daa82404023b";
      const GUEST_LIMITED = "10dae51f-b6af-4016-8d66-8c2a99b929b3";
      if (guestRoleId === RESTRICTED_GUEST) {
        outcome = "pass";
        currentState = "Current state: guest users have restricted access (most restrictive) — they cannot browse users, groups, or other directory objects.";
      } else if (guestRoleId === GUEST_LIMITED) {
        outcome = "pass";
        currentState = "Current state: guest users have limited directory access (standard guest restriction, CIS compliant).";
      } else if (!guestRoleId) {
        outcome = "partial";
        currentState = "Current state: guest user role ID not returned — default permissions may apply. Verify guest access restrictions in Entra External Identities settings.";
      } else {
        outcome = "fail";
        currentState = `Current state: guest users may have member-equivalent access (role ID: ${guestRoleId}). Restrict to guest-level permissions per CIS 5.1.6.2.`;
        extraRemediation = "Set guest user access to 'Guest users have limited access' or 'Guest users have restricted access' in External collaboration settings.";
      }
    }
  } else if (testId === "cis-user-app-restriction") {
    const rawPolicy = signals?.authorizationPolicy;
    const policy = Array.isArray(rawPolicy?.value) ? rawPolicy.value[0] : rawPolicy;
    if (!policy) {
      outcome = "skipped";
      currentState = "Current state: authorization policy could not be read.";
    } else {
      const canCreateApps = policy.defaultUserRolePermissions?.allowedToCreateApps;
      if (canCreateApps === false) {
        outcome = "pass";
        currentState = "Current state: non-admin users are restricted from registering applications (allowedToCreateApps = false). CIS 1.3.4 compliant.";
      } else if (canCreateApps === true) {
        outcome = "fail";
        currentState = "Current state: any user can register applications in the tenant. CIS 1.3.4 requires this be restricted to admins.";
        extraRemediation = "Set 'Users can register applications' to No in Entra ID → User settings.";
      } else {
        outcome = "partial";
        currentState = "Current state: application registration restriction status could not be determined. Verify 'Users can register applications' in Entra User settings.";
      }
    }
  } else if (testId === "cis-tenant-creation") {
    const rawPolicy = signals?.authorizationPolicy;
    const policy = Array.isArray(rawPolicy?.value) ? rawPolicy.value[0] : rawPolicy;
    if (!policy) {
      outcome = "skipped";
      currentState = "Current state: authorization policy could not be read.";
    } else {
      const canCreateTenants = policy.defaultUserRolePermissions?.allowedToCreateTenants;
      if (canCreateTenants === false) {
        outcome = "pass";
        currentState = "Current state: non-admin users are restricted from creating tenants (allowedToCreateTenants = false). CIS 5.1.2.3 compliant.";
      } else if (canCreateTenants === true) {
        outcome = "fail";
        currentState = "Current state: any user can create a new Azure AD tenant — this enables potential data exfiltration via rogue tenants.";
        extraRemediation = "Set 'Restrict non-admin users from creating tenants' to Yes in Entra ID → User settings.";
      } else {
        outcome = "partial";
        currentState = "Current state: tenant creation restriction status could not be determined. Verify in Entra ID → User settings.";
      }
    }
  } else if (testId === "cis-dkim") {
    const controlScores = signals?.secureScore?.value?.[0]?.controlScores || [];
    const dkimControl = controlScores.find((c) => {
      const id = (c.controlId || c.controlName || "").toLowerCase();
      return id.includes("dkim") || id.includes("enabledkim");
    });
    if (!dkimControl) {
      outcome = "not_tested";
      currentState =
        "Current state: DKIM status could not be automatically verified (not present in accessible Secure Score control scores). Manually verify DKIM is enabled for all sending domains in Microsoft 365 Defender → Email & Collaboration → DKIM.";
    } else {
      const scoreVal = typeof dkimControl.score === "number" ? dkimControl.score : 0;
      if (scoreVal > 0) {
        outcome = "pass";
        currentState = `Current state: DKIM control detected in Secure Score (${dkimControl.controlId || dkimControl.controlName}) with positive score — DKIM signing is likely enabled.`;
      } else {
        outcome = "fail";
        currentState = `Current state: DKIM control found in Secure Score (${dkimControl.controlId || dkimControl.controlName}) but score is 0 — DKIM signing may not be fully configured.`;
        extraRemediation = "Enable DKIM for each verified domain in Microsoft 365 Defender → Threat policies → DKIM.";
      }
    }
  } else if (testId === "cis-audit-log") {
    const controlScores = signals?.secureScore?.value?.[0]?.controlScores || [];
    const auditControl = controlScores.find((c) => {
      const id = (c.controlId || c.controlName || "").toLowerCase();
      return id.includes("audit") || id.includes("auditlog") || id.includes("auditdata") || id.includes("unifiedaudit");
    });
    if (!auditControl) {
      outcome = "not_tested";
      currentState =
        "Current state: Audit log status could not be automatically verified via Secure Score. Manually confirm audit log search is enabled in Microsoft Purview → Audit.";
    } else {
      const scoreVal = typeof auditControl.score === "number" ? auditControl.score : 0;
      if (scoreVal > 0) {
        outcome = "pass";
        currentState = `Current state: Audit log control detected in Secure Score (${auditControl.controlId || auditControl.controlName}) with positive score — audit logging appears enabled.`;
      } else {
        outcome = "fail";
        currentState = `Current state: Audit log control found in Secure Score but score is 0 — audit log search may not be enabled.`;
        extraRemediation = "Enable audit log search in Microsoft Purview compliance portal → Audit → Start recording user and admin activity.";
      }
    }
  } else if (testId === "cis-security-defaults") {
    const secDefaults = signals?.identitySecurityDefaults;
    if (!secDefaults) {
      outcome = "skipped";
      currentState = "Current state: security defaults policy could not be read (Policy.Read.All required).";
    } else if (secDefaults.isEnabled === false && hasCa) {
      outcome = "pass";
      currentState = "Current state: security defaults are disabled and Conditional Access policies are in use — this is the correct configuration for CA-managed tenants.";
    } else if (secDefaults.isEnabled === true && !hasCa) {
      outcome = "pass";
      currentState = "Current state: security defaults are enabled, providing baseline MFA and identity protection for this tenant.";
    } else if (secDefaults.isEnabled === false && !hasCa) {
      outcome = "fail";
      currentState = "Current state: security defaults are disabled AND no Conditional Access policies are detected — no baseline identity protection is in place.";
      extraRemediation = "Enable security defaults in Entra ID → Properties → Manage security defaults, or configure equivalent Conditional Access policies.";
    } else {
      outcome = "partial";
      currentState = "Current state: security defaults are enabled alongside Conditional Access policies — these are mutually exclusive. Disable security defaults to avoid conflicts.";
      extraRemediation = "In Entra ID → Properties → Manage security defaults, turn off security defaults once your CA policies cover the same scope.";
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

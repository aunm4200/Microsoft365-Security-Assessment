import { evaluateTestResult } from "../engine.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makeSignals(overrides = {}) {
  return {
    authenticated: true,
    collectedAt: new Date().toISOString(),
    organization: { value: [{ id: "t1", displayName: "Test Tenant" }] },
    secureScore: { value: [{ currentScore: 60, maxScore: 100, controlScores: [] }] },
    secureScoreProfiles: { value: [] },
    conditionalAccessPolicies: {
      value: [
        {
          id: "ca-1",
          displayName: "Require MFA for all users",
          conditions: { users: { includeUsers: ["All"] } },
          grantControls: { builtInControls: ["mfa"] },
        },
      ],
    },
    directoryRoles: {
      value: [
        {
          displayName: "Global Administrator",
          members: [{ id: "u1" }, { id: "u2" }],
        },
      ],
    },
    riskyUsers: { value: [] },
    authorizationPolicy: {
      value: [
        {
          id: "authorizationPolicy",
          guestUserRoleId: "10dae51f-b6af-4016-8d66-8c2a99b929b3",
          permissionGrantPoliciesAssigned: [],
          defaultUserRolePermissions: {
            allowedToCreateApps: false,
            allowedToCreateTenants: false,
          },
        },
      ],
    },
    adminConsentRequestPolicy: { isEnabled: true },
    authenticationMethodsPolicy: {
      authenticationMethodConfigurations: [
        { id: "MicrosoftAuthenticator", state: "enabled" },
        { id: "Sms", state: "disabled" },
      ],
    },
    identitySecurityDefaults: { isEnabled: false },
    errors: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Existing tests — regression checks
// ---------------------------------------------------------------------------
describe("existing evaluators — regression", () => {
  test("tenant-visibility passes when org is readable", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "tenant-visibility");
    expect(outcome).toBe("pass");
  });

  test("tenant-visibility fails when org is missing", () => {
    const { outcome } = evaluateTestResult(
      makeSignals({ organization: { value: [] }, errors: [{ label: "organization", message: "403" }] }),
      "tenant-visibility"
    );
    expect(outcome).toBe("fail");
  });

  test("ca-baseline passes when CA policies exist", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "ca-baseline");
    expect(outcome).toBe("pass");
  });

  test("ca-baseline fails when no CA policies", () => {
    const { outcome } = evaluateTestResult(
      makeSignals({ conditionalAccessPolicies: { value: [] } }),
      "ca-baseline"
    );
    expect(outcome).toBe("fail");
  });

  test("global-admin-limit passes when <= 4 global admins", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "global-admin-limit");
    expect(outcome).toBe("pass");
  });

  test("global-admin-limit fails when > 4 global admins", () => {
    const signals = makeSignals();
    signals.directoryRoles.value[0].members = [
      { id: "u1" }, { id: "u2" }, { id: "u3" }, { id: "u4" }, { id: "u5" },
    ];
    const { outcome } = evaluateTestResult(signals, "global-admin-limit");
    expect(outcome).toBe("fail");
  });

  test("idp-risky-users passes when no active risky users", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "idp-risky-users");
    expect(outcome).toBe("pass");
  });

  test("idp-risky-users fails when > 5 active risky users", () => {
    const signals = makeSignals({
      riskyUsers: {
        value: Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, riskState: "atRisk" })),
      },
    });
    const { outcome } = evaluateTestResult(signals, "idp-risky-users");
    expect(outcome).toBe("fail");
  });

  test("secure-score-floor passes when score >= 50%", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "secure-score-floor");
    expect(outcome).toBe("pass");
  });

  test("secure-score-floor fails when score < 50%", () => {
    const signals = makeSignals({
      secureScore: { value: [{ currentScore: 20, maxScore: 100 }] },
    });
    const { outcome } = evaluateTestResult(signals, "secure-score-floor");
    expect(outcome).toBe("fail");
  });
});

// ---------------------------------------------------------------------------
// CIS — cis-user-consent
// ---------------------------------------------------------------------------
describe("cis-user-consent", () => {
  test("pass: no permission grant policies (fully blocked)", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "cis-user-consent");
    expect(outcome).toBe("pass");
  });

  test("fail: legacy grant policy assigned", () => {
    const signals = makeSignals({
      authorizationPolicy: {
        value: [
          {
            permissionGrantPoliciesAssigned: ["ManagePermissionGrantsForSelf.microsoft-user-default-legacy"],
            defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateTenants: false },
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-user-consent");
    expect(outcome).toBe("fail");
  });

  test("partial: low-risk policy only", () => {
    const signals = makeSignals({
      authorizationPolicy: {
        value: [
          {
            permissionGrantPoliciesAssigned: ["ManagePermissionGrantsForSelf.microsoft-user-default-low"],
            defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateTenants: false },
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-user-consent");
    expect(outcome).toBe("partial");
  });

  test("skipped: authorizationPolicy missing", () => {
    const { outcome } = evaluateTestResult(
      makeSignals({ authorizationPolicy: null, errors: [{ label: "authorizationPolicy", message: "403" }] }),
      "cis-user-consent"
    );
    expect(outcome).toBe("skipped");
  });
});

// ---------------------------------------------------------------------------
// CIS — cis-admin-consent-workflow
// ---------------------------------------------------------------------------
describe("cis-admin-consent-workflow", () => {
  test("pass: isEnabled true", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "cis-admin-consent-workflow");
    expect(outcome).toBe("pass");
  });

  test("fail: isEnabled false", () => {
    const { outcome } = evaluateTestResult(
      makeSignals({ adminConsentRequestPolicy: { isEnabled: false } }),
      "cis-admin-consent-workflow"
    );
    expect(outcome).toBe("fail");
  });

  test("skipped: policy missing", () => {
    const { outcome } = evaluateTestResult(
      makeSignals({ adminConsentRequestPolicy: null }),
      "cis-admin-consent-workflow"
    );
    expect(outcome).toBe("skipped");
  });
});

// ---------------------------------------------------------------------------
// CIS — cis-guest-access
// ---------------------------------------------------------------------------
describe("cis-guest-access", () => {
  test("pass: restricted guest role (most restrictive)", () => {
    const signals = makeSignals({
      authorizationPolicy: {
        value: [
          {
            guestUserRoleId: "2af84b1e-32c8-42b7-82bc-daa82404023b",
            permissionGrantPoliciesAssigned: [],
            defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateTenants: false },
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-guest-access");
    expect(outcome).toBe("pass");
  });

  test("pass: limited guest role (10dae51f)", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "cis-guest-access");
    expect(outcome).toBe("pass");
  });

  test("fail: member-equivalent guest role", () => {
    const signals = makeSignals({
      authorizationPolicy: {
        value: [
          {
            guestUserRoleId: "bf6f1c8d-1234-4567-89ab-1234567890ab",
            permissionGrantPoliciesAssigned: [],
            defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateTenants: false },
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-guest-access");
    expect(outcome).toBe("fail");
  });

  test("partial: guestUserRoleId is null", () => {
    const signals = makeSignals({
      authorizationPolicy: {
        value: [
          {
            guestUserRoleId: null,
            permissionGrantPoliciesAssigned: [],
            defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateTenants: false },
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-guest-access");
    expect(outcome).toBe("partial");
  });
});

// ---------------------------------------------------------------------------
// CIS — cis-user-app-restriction
// ---------------------------------------------------------------------------
describe("cis-user-app-restriction", () => {
  test("pass: allowedToCreateApps false", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "cis-user-app-restriction");
    expect(outcome).toBe("pass");
  });

  test("fail: allowedToCreateApps true", () => {
    const signals = makeSignals({
      authorizationPolicy: {
        value: [
          {
            guestUserRoleId: "10dae51f-b6af-4016-8d66-8c2a99b929b3",
            permissionGrantPoliciesAssigned: [],
            defaultUserRolePermissions: { allowedToCreateApps: true, allowedToCreateTenants: false },
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-user-app-restriction");
    expect(outcome).toBe("fail");
  });

  test("partial: allowedToCreateApps undefined", () => {
    const signals = makeSignals({
      authorizationPolicy: {
        value: [
          {
            guestUserRoleId: "10dae51f-b6af-4016-8d66-8c2a99b929b3",
            permissionGrantPoliciesAssigned: [],
            defaultUserRolePermissions: {},
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-user-app-restriction");
    expect(outcome).toBe("partial");
  });
});

// ---------------------------------------------------------------------------
// CIS — cis-tenant-creation
// ---------------------------------------------------------------------------
describe("cis-tenant-creation", () => {
  test("pass: allowedToCreateTenants false", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "cis-tenant-creation");
    expect(outcome).toBe("pass");
  });

  test("fail: allowedToCreateTenants true", () => {
    const signals = makeSignals({
      authorizationPolicy: {
        value: [
          {
            guestUserRoleId: "10dae51f-b6af-4016-8d66-8c2a99b929b3",
            permissionGrantPoliciesAssigned: [],
            defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateTenants: true },
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-tenant-creation");
    expect(outcome).toBe("fail");
  });
});

// ---------------------------------------------------------------------------
// CIS — cis-dkim
// ---------------------------------------------------------------------------
describe("cis-dkim", () => {
  test("pass: DKIM control in secure score with positive score", () => {
    const signals = makeSignals({
      secureScore: {
        value: [
          {
            currentScore: 60,
            maxScore: 100,
            controlScores: [{ controlId: "EnableDKIM", controlName: "Enable DKIM", score: 10 }],
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-dkim");
    expect(outcome).toBe("pass");
  });

  test("fail: DKIM control found but score is 0", () => {
    const signals = makeSignals({
      secureScore: {
        value: [
          {
            currentScore: 60,
            maxScore: 100,
            controlScores: [{ controlId: "EnableDKIM", score: 0 }],
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-dkim");
    expect(outcome).toBe("fail");
  });

  test("not_tested: no DKIM control in score", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "cis-dkim");
    expect(outcome).toBe("not_tested");
  });
});

// ---------------------------------------------------------------------------
// CIS — cis-audit-log
// ---------------------------------------------------------------------------
describe("cis-audit-log", () => {
  test("pass: audit control in secure score with score > 0", () => {
    const signals = makeSignals({
      secureScore: {
        value: [
          {
            currentScore: 60,
            maxScore: 100,
            controlScores: [{ controlId: "TurnOnAuditDataRecording", score: 10 }],
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-audit-log");
    expect(outcome).toBe("pass");
  });

  test("fail: audit control found but score is 0", () => {
    const signals = makeSignals({
      secureScore: {
        value: [
          {
            currentScore: 60,
            maxScore: 100,
            controlScores: [{ controlId: "TurnOnAuditDataRecording", score: 0 }],
          },
        ],
      },
    });
    const { outcome } = evaluateTestResult(signals, "cis-audit-log");
    expect(outcome).toBe("fail");
  });

  test("not_tested: no audit control in score", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "cis-audit-log");
    expect(outcome).toBe("not_tested");
  });
});

// ---------------------------------------------------------------------------
// CIS — cis-security-defaults
// ---------------------------------------------------------------------------
describe("cis-security-defaults", () => {
  test("pass: defaults off + CA policies present (correct CA-managed config)", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "cis-security-defaults");
    expect(outcome).toBe("pass");
  });

  test("pass: defaults on + no CA policies (defaults providing baseline)", () => {
    const signals = makeSignals({
      conditionalAccessPolicies: { value: [] },
      identitySecurityDefaults: { isEnabled: true },
    });
    const { outcome } = evaluateTestResult(signals, "cis-security-defaults");
    expect(outcome).toBe("pass");
  });

  test("fail: defaults off + no CA policies (no protection)", () => {
    const signals = makeSignals({
      conditionalAccessPolicies: { value: [] },
      identitySecurityDefaults: { isEnabled: false },
    });
    const { outcome } = evaluateTestResult(signals, "cis-security-defaults");
    expect(outcome).toBe("fail");
  });

  test("partial: defaults on + CA policies present (conflict)", () => {
    const signals = makeSignals({ identitySecurityDefaults: { isEnabled: true } });
    const { outcome } = evaluateTestResult(signals, "cis-security-defaults");
    expect(outcome).toBe("partial");
  });

  test("skipped: identitySecurityDefaults is null", () => {
    const { outcome } = evaluateTestResult(
      makeSignals({ identitySecurityDefaults: null }),
      "cis-security-defaults"
    );
    expect(outcome).toBe("skipped");
  });
});

// ---------------------------------------------------------------------------
// Edge cases — unknown test ID
// ---------------------------------------------------------------------------
describe("unknown test ID", () => {
  test("returns partial for unmapped test ID", () => {
    const { outcome } = evaluateTestResult(makeSignals(), "unknown-test-xyz");
    expect(outcome).toBe("partial");
  });
});

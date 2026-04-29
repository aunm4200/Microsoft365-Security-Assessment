import { buildAlphaboldControls } from "./alphaboldControls.js";

const frameworkOptions = [
  {
    id: "hipaa",
    name: "HIPAA Security Rule",
    shortName: "HIPAA",
    description:
      "Full safeguards list from 45 CFR 164.308/310/312/314 with M365-focused implementation guidance (illustrative, not legal advice).",
  },
  {
    id: "soc2",
    name: "SOC 2 Type II (TSC alignment)",
    shortName: "SOC 2 Type II",
    description:
      "Expanded Trust Services Criteria set: Common Criteria (CC) + Availability (A), Confidentiality (C), Processing Integrity (PI), and Privacy (P).",
  },
  {
    id: "nist-csf",
    name: "NIST CSF 2.0",
    shortName: "NIST CSF",
    description:
      "Subcategory-based catalog from CSF 2.0 Core identifiers; checks currently automate only a subset.",
  },
  {
    id: "cis-m365",
    name: "CIS Microsoft 365 Foundations Benchmark",
    shortName: "CIS M365",
    description:
      "CIS Microsoft 365 Foundations Benchmark v6.0.1 controls mapped to Maester MT.* tests. Identity, consent, authentication, conditional access, and email security controls — automated where Graph APIs permit, documented for manual review elsewhere.",
  },
  {
    id: "iso27001",
    name: "ISO/IEC 27001:2022 Annex A",
    shortName: "ISO 27001",
    description:
      "Annex A control identifiers across A.5-A.8 with implementation guidance aligned to M365 and Entra.",
  },
  {
    id: "pci-dss",
    name: "PCI DSS v4.0.1 (identity/cloud slice)",
    shortName: "PCI DSS",
    description:
      "Expanded requirement and sub-requirement identifiers (v4.0.1) with M365-focused guidance where applicable.",
  },
  {
    id: "alphabold",
    name: "AlphaBold Assessment",
    shortName: "AlphaBold",
    description:
      "Structured evaluation for Microsoft 365 aligned with Microsoft security benchmarks, Zero Trust principles, and Microsoft cloud security guidance—covering identity and access, collaboration workload controls, data governance, and continuous posture improvement. Automated scoring uses Microsoft Graph where supported; additional controls may require administrative review or extended telemetry.",
  },
];

const testCatalog = {
  "tenant-visibility": { maesterId: "MT-ORG-001" },
  "ca-baseline": { maesterId: "MT-CA-100" },
  "mfa-all-users": { maesterId: "MT-1007" },
  "mfa-admins": { maesterId: "MT-1006" },
  "global-admin-limit": { maesterId: "MT-1032" },
  "ca-legacy-block": { maesterId: "MT-CA-110" },
  "privileged-exposure": { maesterId: "MT-ID-200" },
  "idp-risky-users": { maesterId: "MT-ID-300" },
  "secure-score-floor": { maesterId: "MT-SS-001" },
  "ab-risk-ca-policies": { maesterId: "AB-CA-RISK" },
  "ab-location-ca-policies": { maesterId: "AB-CA-GEO" },
  "ab-session-ca-heuristic": { maesterId: "AB-CA-SES" },
  "cis-user-consent": { maesterId: "CIS-5.1.5.1" },
  "cis-admin-consent-workflow": { maesterId: "CIS-5.1.5.2" },
  "cis-guest-access": { maesterId: "CIS-5.1.6.2" },
  "cis-user-app-restriction": { maesterId: "CIS-1.3.4" },
  "cis-tenant-creation": { maesterId: "CIS-5.1.2.3" },
  "cis-dkim": { maesterId: "CIS-2.1.9" },
  "cis-audit-log": { maesterId: "CIS-3.1.1" },
  "cis-security-defaults": { maesterId: "CIS-SD" },
};

function makeControl(controlRef, requirement, howToAchieve, testId = "not_tested", maesterId = "—") {
  return { controlRef, requirement, howToAchieve, testId, maesterId };
}

const hipaaRefs = [
  "164.308(a)(1)",
  "164.308(a)(2)",
  "164.308(a)(3)",
  "164.308(a)(4)",
  "164.308(a)(5)",
  "164.308(a)(6)",
  "164.308(a)(7)",
  "164.308(a)(8)",
  "164.308(b)",
  "164.308(b)(1)",
  "164.308(b)(2)",
  "164.308(b)(3)",
  "164.310(a)(1)",
  "164.310(b)",
  "164.310(c)",
  "164.310(d)(1)",
  "164.312(a)(1)",
  "164.312(a)(2)",
  "164.312(b)",
  "164.312(c)(1)",
  "164.312(c)(2)",
  "164.312(d)",
  "164.312(e)(1)",
  "164.312(e)(2)",
  "164.314(a)",
  "164.314(a)(1)",
  "164.314(b)(1)",
];

const hipaaControls = hipaaRefs.map((ref) => {
  let testId = "not_tested";
  if (ref === "164.308(a)(1)" || ref === "164.308(a)(2)") testId = "tenant-visibility";
  else if (ref === "164.312(d)" || ref === "164.312(a)(1)") testId = "ca-baseline";
  else if (ref === "164.312(e)(1)" || ref === "164.312(e)(2)") testId = "ca-legacy-block";
  else if (ref === "164.308(a)(3)" || ref === "164.308(a)(4)") testId = "privileged-exposure";
  else if (ref === "164.308(a)(6)") testId = "idp-risky-users";
  else if (ref === "164.308(a)(8)") testId = "secure-score-floor";

  return makeControl(
    ref,
    `Implement HIPAA Security Rule safeguard ${ref} and maintain documented evidence of design and operation.`,
    "Define policy, assign owner, configure related M365/Entra controls, and retain auditable evidence (settings, logs, review cadence).",
    testId
  );
});

const soc2Refs = [
  "A1.1","A1.2","A1.3","C1.1","C1.2","CC1.1","CC1.2","CC1.3","CC1.4","CC1.5","CC2.1","CC2.2","CC2.3",
  "CC3.1","CC3.2","CC3.3","CC3.4","CC4.1","CC4.2","CC5.1","CC5.2","CC5.3","CC6.1","CC6.2","CC6.3","CC6.4",
  "CC6.5","CC6.6","CC6.7","CC6.8","CC7.1","CC7.2","CC7.3","CC7.4","CC7.5","CC8.1","CC9.1","CC9.2",
  "P1.0","P1.1","P2.0","P2.1","P3.0","P3.1","P3.2","P4.0","P4.1","P4.2","P4.3","P5.0","P5.1","P5.2",
  "P6.0","P6.1","P6.2","P6.3","P6.4","P6.5","P6.6","P6.7","P7.0","P7.1","P8.0","P8.1","PI1.1","PI1.2","PI1.3","PI1.4","PI1.5",
];

function soc2TestMap(ref) {
  if (ref.startsWith("CC1") || ref.startsWith("CC2") || ref.startsWith("CC3")) return "tenant-visibility";
  if (ref === "CC6.1" || ref === "CC6.2") return "mfa-all-users";
  if (ref === "CC6.3" || ref === "CC6.8") return "mfa-admins";
  if (ref === "CC6.6") return "ca-legacy-block";
  if (ref.startsWith("CC6")) return "ca-baseline";
  if (ref.startsWith("CC7")) return "idp-risky-users";
  if (ref.startsWith("CC9")) return "global-admin-limit";
  if (ref.startsWith("CC4") || ref.startsWith("A1")) return "secure-score-floor";
  return "secure-score-floor";
}

const soc2Controls = soc2Refs.map((ref) =>
  makeControl(
    ref,
    `Address SOC 2 Trust Services criterion ${ref} with designed, implemented, and evidenced controls over the reporting period.`,
    "Map this criterion to policy + process + technical control evidence (tickets, approvals, logs, tests), and retain samples for SOC 2 Type II examination.",
    soc2TestMap(ref)
  )
);

const nistRefs = [
  "DE.AE-02","DE.AE-03","DE.AE-04","DE.AE-06","DE.AE-07","DE.AE-08","DE.CM-01","DE.CM-02","DE.CM-03","DE.CM-06","DE.CM-09",
  "GV.OC-01","GV.OC-02","GV.OC-03","GV.OC-04","GV.OC-05","GV.OV-01","GV.OV-02","GV.OV-03","GV.PO-01","GV.PO-02","GV.RM-01",
  "GV.RM-02","GV.RM-03","GV.RM-04","GV.RM-05","GV.RM-06","GV.RM-07","GV.RR-01","GV.RR-02","GV.RR-03","GV.RR-04","GV.SC-01",
  "GV.SC-02","GV.SC-03","GV.SC-04","GV.SC-05","GV.SC-06","GV.SC-07","GV.SC-08","GV.SC-09","GV.SC-10","ID.AM-01","ID.AM-02",
  "ID.AM-03","ID.AM-04","ID.AM-05","ID.AM-07","ID.AM-08","ID.IM-01","ID.IM-02","ID.IM-03","ID.IM-04","ID.RA-01","ID.RA-02",
  "ID.RA-03","ID.RA-04","ID.RA-05","ID.RA-06","ID.RA-07","ID.RA-08","ID.RA-09","ID.RA-10","PR.AA-01","PR.AA-03","PR.AA-04",
  "PR.AA-05","PR.AA-06","PR.AT-01","PR.AT-02","PR.DS-01","PR.DS-02","PR.DS-10","PR.DS-11","PR.IR-01","PR.IR-02","PR.IR-03",
  "PR.IR-04","PR.PS-01","PR.PS-02","PR.PS-03","PR.PS-04","PR.PS-05","PR.PS-06","RC.CO-03","RC.CO-04","RC.RP-01","RC.RP-02",
  "RC.RP-03","RC.RP-04","RC.RP-05","RC.RP-06","RS.AN-03","RS.AN-06","RS.AN-07","RS.AN-08","RS.CO-02","RS.CO-03","RS.MA-01",
  "RS.MA-02","RS.MA-03","RS.MA-04","RS.MA-05","RS.MI-01","RS.MI-02"
];

function nistTestMapping(ref) {
  if (ref.startsWith("ID.AM")) return "tenant-visibility";
  if (ref === "PR.AA-01") return "mfa-all-users";
  if (ref === "PR.AA-03" || ref === "PR.AA-04") return "mfa-admins";
  if (ref === "PR.AA-05" || ref === "PR.AA-06") return "global-admin-limit";
  if (ref.startsWith("PR.PS") || ref.startsWith("PR.IR")) return "ca-baseline";
  if (ref.startsWith("DE.") || ref.startsWith("RS.")) return "idp-risky-users";
  if (ref.startsWith("GV.OV") || ref.startsWith("ID.IM")) return "secure-score-floor";
  return "secure-score-floor";
}

const nistControls = nistRefs.map((ref) =>
  makeControl(
    ref,
    `Implement NIST CSF 2.0 subcategory ${ref} as documented in your target profile and operating procedures.`,
    "Define owner, desired outcome, and measurement for this subcategory; implement in Microsoft 365/Entra controls and validate on a recurring cadence.",
    nistTestMapping(ref)
  )
);

const maesterLines = `
MT.1001|At least one Conditional Access policy is configured with device compliance
MT.1002|Enforce credential configurations on apps and service principals
MT.1003|At least one Conditional Access policy is configured with All cloud apps
MT.1004|At least one Conditional Access policy is configured with All Cloud Apps and All Users
MT.1005|All Conditional Access policies exclude at least one emergency account or group
MT.1006|At least one Conditional Access policy requires MFA for users with administrator roles
MT.1007|At least one Conditional Access policy requires MFA for all users
MT.1008|At least one Conditional Access policy requires MFA for Azure management
MT.1009|At least one Conditional Access policy blocks legacy authentication
MT.1010|At least one Conditional Access policy blocks Exchange ActiveSync legacy authentication
MT.1011|At least one Conditional Access policy secures security info registration from trusted locations
MT.1012|At least one Conditional Access policy requires MFA for risky sign-ins
MT.1013|At least one Conditional Access policy requires password change when user risk is high
MT.1014|At least one Conditional Access policy requires compliant or hybrid joined devices for admins
MT.1015|At least one Conditional Access policy blocks unknown or unsupported device platforms
MT.1016|At least one Conditional Access policy requires MFA for guest access
MT.1017|At least one Conditional Access policy enforces non-persistent browser session for non-corporate devices
MT.1018|At least one Conditional Access policy enforces sign-in frequency for non-corporate devices
MT.1019|At least one Conditional Access policy enables application enforced restrictions
MT.1020|Conditional Access policies exclude directory synchronization accounts or do not scope them
MT.1021|Security Defaults are enabled
MT.1022|All users utilizing P1 should be licensed
MT.1023|All users utilizing P2 should be licensed
MT.1024|Microsoft Entra recommendations
MT.1025|No external user with permanent role assignment on control plane
MT.1026|No hybrid user with permanent role assignment on control plane
MT.1027|No service principal with client secret and permanent role assignment on control plane
MT.1028|No user with mailbox and permanent role assignment on control plane
MT.1029|Stale accounts are not assigned to privileged roles
MT.1030|Eligible role assignments on control plane are in use
MT.1031|Privileged roles on control plane are managed by PIM only
MT.1032|Limited number of Global Admins are assigned
MT.1033|User should be blocked from using legacy authentication
MT.1034|Emergency access users should not be blocked
MT.1035|Groups assigned to CA should be protected by RMAU/RAG
MT.1036|Excluded objects should have fallback include in another policy
MT.1037|Only users with Presenter role are allowed to present in Teams meetings
MT.1038|Conditional Access policies should not include or exclude deleted groups
MT.1039|MailTips are enabled for end users
MT.1041|Users installing Outlook add-ins is not allowed
MT.1042|Restrict dial-in users from bypassing Teams meeting lobby
MT.1043|Spam confidence level in transport rules for specific domains
MT.1044|Modern authentication for Exchange Online is enabled
MT.1045|Only invited users should be automatically admitted to Teams meetings
MT.1046|Restrict anonymous users from joining meetings
MT.1047|Restrict anonymous users from starting Teams meetings
MT.1048|Limit external participants from having control in Teams meetings
MT.1049|Sign-in risk and user risk conditions are separate CA policies
MT.1050|Apps with high-risk permissions have no direct path to Global Admin
MT.1051|Apps with high-risk permissions have no indirect path to Global Admin
MT.1052|At least one Conditional Access policy targets Device Code flow
MT.1053|Intune automatic device clean-up rule is configured
MT.1054|Intune built-in compliance marks no-policy devices as non-compliant
MT.1055|Microsoft 365 Group and Team creation restricted to approved users
MT.1056|User Access Administrator not permanently assigned at root scope
MT.1057|App registrations should no longer use secrets
MT.1058|Exchange Application Access Policies configured
MT.1059|Microsoft Defender for Identity health issues resolved
MT.1060|Drift tests
MT.1062|Direct Send is set to rejected
MT.1066|CA policies should not reference non-existent users/groups/roles
MT.1067|Authentication method policies should not reference non-existent groups
MT.1071|At least one Conditional Access policy explicitly includes Azure DevOps
MT.1072|No conditional access policy requires approved client app
MT.1073|Soft and hard matching of synchronized objects should be blocked
MT.1074|Mailbox should not use onmicrosoft.com as primary SMTP
MT.1076|MOERA should not be used for sent mail
MT.1077|App registrations with privileged API permissions should have no owners
MT.1078|App registrations with highly privileged directory roles should not have owners
MT.1079|Privileged API permissions on service principals should not remain unused
MT.1080|Credentials/tokens/cookies from highly privileged users should not be exposed on vulnerable endpoints
MT.1081|Hybrid users should not be assigned Entra ID role assignments
MT.1083|Delicensing Resiliency is enabled
MT.1084|Seamless SSO should be disabled for all domains on Entra Connect servers
MT.1085|No pending approvals for Critical Asset Management
`;

function mapMaesterToTest(id) {
  // Conditional Access — baseline coverage
  if (["MT.1001", "MT.1003", "MT.1004", "MT.1005", "MT.1008", "MT.1015", "MT.1019", "MT.1035", "MT.1036", "MT.1038", "MT.1052", "MT.1066"].includes(id)) return "ca-baseline";
  // MFA — all users
  if (["MT.1007", "MT.1016"].includes(id)) return "mfa-all-users";
  // MFA — admins
  if (["MT.1006", "MT.1014"].includes(id)) return "mfa-admins";
  // Risk-based CA (sign-in risk / user risk conditions)
  if (["MT.1012", "MT.1013", "MT.1049"].includes(id)) return "ab-risk-ca-policies";
  // Risky users triage
  if (["MT.1059"].includes(id)) return "idp-risky-users";
  // Legacy authentication block
  if (["MT.1009", "MT.1010", "MT.1033", "MT.1044"].includes(id)) return "ca-legacy-block";
  // Session controls
  if (["MT.1017", "MT.1018"].includes(id)) return "ab-session-ca-heuristic";
  // Named location / geo-based CA
  if (["MT.1011", "MT.1020"].includes(id)) return "ab-location-ca-policies";
  // Global admin / privileged role management
  if (["MT.1025", "MT.1026", "MT.1027", "MT.1028", "MT.1029", "MT.1030", "MT.1031", "MT.1032", "MT.1056", "MT.1078", "MT.1081"].includes(id)) return "global-admin-limit";
  // User consent & app registration restrictions
  if (["MT.1022", "MT.1023", "MT.1034", "MT.1067"].includes(id)) return "cis-user-consent";
  // User-owned app / tenant creation restrictions
  if (["MT.1041", "MT.1055", "MT.1057", "MT.1058", "MT.1073"].includes(id)) return "cis-user-app-restriction";
  // Security defaults
  if (["MT.1021"].includes(id)) return "cis-security-defaults";
  // DKIM / mail auth
  if (["MT.1062", "MT.1074", "MT.1076"].includes(id)) return "cis-dkim";
  // Secure score / posture / risk
  if (["MT.1024", "MT.1050", "MT.1051", "MT.1060", "MT.1077", "MT.1079", "MT.1080", "MT.1083", "MT.1084", "MT.1085"].includes(id)) return "secure-score-floor";
  // Teams meeting / lobby controls → not automatable via Graph, use ca-baseline as proxy
  if (["MT.1037", "MT.1042", "MT.1045", "MT.1046", "MT.1047", "MT.1048"].includes(id)) return "ca-baseline";
  return "ca-baseline";
}

const cisControls = maesterLines
  .trim()
  .split("\n")
  .map((line) => {
    const [id, name] = line.split("|");
    return makeControl(
      id,
      name,
      "Implement the corresponding Microsoft 365 / Entra configuration and keep test evidence (policy export, screenshot, query output, and change approval).",
      mapMaesterToTest(id),
      id
    );
  });

const isoRefs = [
  "A.5.1","A.5.2","A.5.3","A.5.4","A.5.5","A.5.6","A.5.7","A.5.8","A.5.9","A.5.10","A.5.11","A.5.12","A.5.13","A.5.14","A.5.15","A.5.16","A.5.17","A.5.18","A.5.19","A.5.20","A.5.21","A.5.22","A.5.23","A.5.24","A.5.25","A.5.26","A.5.27","A.5.28","A.5.29","A.5.30","A.5.31","A.5.32","A.5.33","A.5.34","A.5.35","A.5.36","A.5.37",
  "A.6.1","A.6.2","A.6.3","A.6.4","A.6.5","A.6.6","A.6.7","A.6.8",
  "A.7.1","A.7.2","A.7.3","A.7.4","A.7.5","A.7.6","A.7.7","A.7.8","A.7.9","A.7.10","A.7.11","A.7.12","A.7.13","A.7.14",
  "A.8.1","A.8.2","A.8.3","A.8.4","A.8.5","A.8.6","A.8.7","A.8.8","A.8.9","A.8.10","A.8.11","A.8.12","A.8.13","A.8.14","A.8.15","A.8.16","A.8.17","A.8.18","A.8.19","A.8.20","A.8.21","A.8.22","A.8.23","A.8.24","A.8.25","A.8.26","A.8.27","A.8.28","A.8.29","A.8.30","A.8.31","A.8.32","A.8.33","A.8.34",
];

function isoTestMap(ref) {
  if (ref === "A.5.9" || ref === "A.5.15") return "tenant-visibility";
  if (ref === "A.5.15" || ref === "A.8.5") return "mfa-all-users";
  if (ref === "A.5.16" || ref === "A.8.4") return "mfa-admins";
  if (ref === "A.5.17" || ref === "A.8.23") return "ca-legacy-block";
  if (ref === "A.5.2" || ref === "A.5.3" || ref === "A.6.1") return "global-admin-limit";
  if (ref === "A.5.24" || ref === "A.8.16") return "idp-risky-users";
  if (ref === "A.5.36" || ref === "A.5.37") return "secure-score-floor";
  return "ca-baseline";
}

const isoControls = isoRefs.map((ref) =>
  makeControl(
    ref,
    `Implement ISO/IEC 27001:2022 Annex A control ${ref} within your ISMS scope and supporting procedures.`,
    "Define control objective, owner, and operation evidence; map to M365/Entra technical settings and governance records.",
    isoTestMap(ref)
  )
);

const pciRefs = [
  "1.1","1.1.1","1.1.2","1.2","1.2.1","1.2.2","1.2.3","1.2.4","1.2.5","1.2.6","1.2.7","1.2.8","1.3","1.3.1","1.3.2","1.3.3",
  "1.4","1.4.1","1.4.2","1.4.3","1.4.4","1.4.5","1.5","1.5.1","2.1","2.1.1","2.1.2","2.2","2.2.1","2.2.2","2.2.3","2.2.4","2.2.5","2.2.6","2.2.7",
  "2.3","2.3.1","2.3.2","2.4","2.5","2.5.1","2.5.2","2.6","2.6.1","3.1","3.1.1","3.1.2","3.2","3.2.1","3.3","3.3.1","3.3.2","3.3.3","3.4","3.4.1","3.4.2",
  "3.5","3.5.1","3.6","3.6.1","3.7","3.7.1","3.7.2","3.7.3","3.7.4","3.7.5","3.7.6","3.7.7","3.7.8","3.7.9","4.1","4.1.1","4.1.2","4.1.4","4.2","4.2.1","4.2.2",
  "4.3","4.6","4.7.2","4.9.3","5.1","5.1.1","5.1.2","5.2","5.2.1","5.2.2","5.2.3","5.3","5.3.1","5.3.2","5.3.3","5.3.4","5.3.5","5.4","5.4.1","6.1","6.1.1","6.1.2",
  "6.2","6.2.1","6.2.2","6.2.3","6.2.4","6.3","6.3.1","6.3.2","6.3.3","6.3.7","6.4","6.4.1","6.4.2","6.4.3","6.5","6.5.1","6.5.2","6.5.3","6.5.4","6.5.5","6.5.6","7.1","7.1.1",
  "7.1.2","7.2","7.2.1","7.2.2","7.2.3","7.2.4","7.2.5","7.2.6","7.3","7.3.1","7.3.2","7.3.3","8.1","8.1.1","8.1.2","8.2","8.2.1","8.2.2","8.2.3","8.2.4","8.2.5","8.2.6","8.2.7",
  "8.2.8","8.3","8.3.1","8.3.2","8.3.3","8.3.4","8.3.5","8.3.6","8.3.7","8.3.8","8.3.9","8.3.10","8.3.11","8.4","8.4.1","8.4.2","8.4.3","8.5","8.5.1","8.6","8.6.1","8.6.2","8.6.3","9.1",
  "9.1.1","9.1.2","9.2","9.2.1","9.2.2","9.2.3","9.2.4","9.3","9.3.1","9.3.2","9.3.3","9.3.4","9.4","9.4.1","9.4.2","9.4.3","9.4.4","9.4.5","9.4.6","9.4.7","9.5","9.5.1","10.1","10.1.1",
  "10.1.2","10.2","10.2.1","10.2.2","10.3","10.3.1","10.3.2","10.3.3","10.3.4","10.4","10.4.1","10.4.2","10.4.3","10.5","10.5.1","10.6","10.6.1","10.6.2","10.6.3","10.7","10.7.1","10.7.2",
  "10.7.3","11.1","11.1.1","11.1.2","11.2","11.2.1","11.2.2","11.3","11.3.1","11.3.2","11.4","11.4.1","11.4.2","11.4.3","11.4.4","11.4.5","11.4.6","11.4.7","11.5","11.5.1","11.5.2","11.6","11.6.1",
  "12.1","12.1.1","12.1.2","12.1.3","12.1.4","12.2","12.2.1","12.3","12.3.1","12.3.2","12.3.3","12.3.4","12.4","12.4.1","12.4.2","12.5","12.5.1","12.5.2","12.5.3","12.6","12.6.1","12.6.2","12.6.3",
  "12.7","12.7.1","12.8","12.8.1","12.8.2","12.8.3","12.8.4","12.8.5","12.9","12.9.1","12.9.2","12.10","12.10.1","12.10.2","12.10.3","12.10.4","12.10.5","12.10.6","12.10.7",
];

function pciTestMap(ref) {
  const major = Number(ref.split(".")[0]);
  if (major === 1) return "tenant-visibility";
  if (major === 4) return "ca-legacy-block";
  if (major === 7) return "global-admin-limit";
  if (major === 8) return "mfa-all-users";
  if (major === 9) return "mfa-admins";
  if (major === 10) return "idp-risky-users";
  if (major === 12 || major === 2) return "secure-score-floor";
  return "ca-baseline";
}

const pciControls = pciRefs.map((ref) =>
  makeControl(
    `Req. ${ref}`,
    `Implement PCI DSS v4.0.1 control ${ref} as applicable to your scoped environment and entity role.`,
    "Document applicability, ownership, and evidence for this control. Where M365/Entra is in scope, enforce least privilege, strong authentication, logging, and periodic review.",
    pciTestMap(ref)
  )
);

const alphaboldControls = buildAlphaboldControls(makeControl);

export const frameworkCatalog = {
  defaultFramework: "nist-csf",
  frameworkOptions,
  testCatalog,
  controlsByFramework: {
    hipaa: hipaaControls,
    soc2: soc2Controls,
    "nist-csf": nistControls,
    "cis-m365": cisControls,
    iso27001: isoControls,
    "pci-dss": pciControls,
    alphabold: alphaboldControls,
  },
};


/**
 * AlphaBold Assessment — Microsoft 365 security control catalog (identity, collaboration, governance).
 * Automated checks use Graph signals already collected by the engine; items marked not_tested require
 * Exchange/Purview/Teams admin APIs or manual evidence review.
 */
export function buildAlphaboldControls(make) {
  return [
    make(
      "AB-SS-01",
      "Maintain visibility into tenant-wide Microsoft Secure Score and a prioritized remediation backlog with measurable trend toward improved posture.",
      "Review Secure Score categories in Microsoft 365 Defender / Defender portal; assign owners to recommendations; track remediation over time.",
      "secure-score-floor",
      "AB-SS-01"
    ),
    make(
      "AB-IM-01",
      "Configure least-privilege administrative accounts (standing privilege minimized; license-dependent capabilities such as Entra ID P2 may apply).",
      "Use Privileged Identity Management (PIM), separate admin vs user accounts, access reviews, and limit permanent Global Administrator assignments.",
      "privileged-exposure",
      "AB-IM-01"
    ),
    make(
      "AB-IM-02",
      "Multi-factor authentication (MFA) for administrator sign-ins.",
      "Require MFA for privileged roles via Conditional Access (and phishing-resistant methods where required).",
      "mfa-admins",
      "AB-IM-02"
    ),
    make(
      "AB-IM-03",
      "Multi-factor authentication (MFA) for all users, enforced consistently across applicable sign-in scenarios.",
      "Maintain CA policies requiring MFA for all users with tightly controlled break-glass exclusions.",
      "mfa-all-users",
      "AB-IM-03"
    ),
    make(
      "AB-IM-04",
      "Policies to block legacy authentication.",
      "Deploy CA grant/block rules for legacy clients; monitor sign-ins using legacy authentication in Entra reporting.",
      "ca-legacy-block",
      "AB-IM-04"
    ),
    make(
      "AB-IM-05",
      "Self-service password reset (SSPR) enabled for appropriate users.",
      "Configure authentication methods + SSPR registration policy in Entra; verify security info registration reporting.",
      "not_tested",
      "AB-IM-05"
    ),
    make(
      "AB-IM-06",
      "Enable Identity Protection user risk and sign-in risk policies (assessment: not configured).",
      "License Entra ID P2 where needed; enable user risk and sign-in risk Conditional Access policies or ID Protection risk policies.",
      "ab-risk-ca-policies",
      "AB-IM-06"
    ),
    make(
      "AB-IM-07",
      "Geo-location-based Conditional Access restrictions (assessment: not configured).",
      "Define named locations; apply CA policies that include/exclude countries or trusted IPs per risk appetite.",
      "ab-location-ca-policies",
      "AB-IM-07"
    ),
    make(
      "AB-IM-08",
      "Password expiration policy aligned to organizational policy (sample: 120 days configured).",
      "Prefer passwordless/phishing-resistant auth; if expiry is required, align with NIST/organizational standards and monitor lockouts.",
      "not_tested",
      "AB-IM-08"
    ),
    make(
      "AB-IM-09",
      "Session controls for privileged or sensitive access (session policy configured — needs periodic review).",
      "Use CA session controls (sign-in frequency, persistent browser, authentication strength) for privileged workloads.",
      "ab-session-ca-heuristic",
      "AB-IM-09"
    ),
    make(
      "AB-IM-10",
      "Global Administrator count within organizational target (best practice: few permanent Global Admins).",
      "Reduce permanent Global Admins to a small set (e.g. ≤4), use PIM for elevation, document break-glass accounts.",
      "global-admin-limit",
      "AB-IM-10"
    ),
    make(
      "AB-IM-11",
      "Triage Identity Protection risky users and integrate with incident response.",
      "Process risky users list, force password reset or block access per playbook; close risks with evidence.",
      "idp-risky-users",
      "AB-IM-11"
    ),
    make(
      "AB-EX-01",
      "Email: Common Attachment Types filter (anti-malware common attachments).",
      "In Exchange Online Protection / Defender policies, enable filtering for common dangerous attachment types.",
      "not_tested",
      "AB-EX-01"
    ),
    make(
      "AB-EX-02",
      "Transport rule to label / warn on external email (external sender banner).",
      "Configure Exchange mail flow rules tagging external messages; test client rendering (Outlook, OWA, mobile).",
      "not_tested",
      "AB-EX-02"
    ),
    make(
      "AB-EX-03",
      "Transport rule to block auto-forwarded email to external domains.",
      "Create remote-domain / transport rules restricting automatic forwarding and external forwarding exceptions.",
      "not_tested",
      "AB-EX-03"
    ),
    make(
      "AB-EX-04",
      "Sender Policy Framework (SPF) published for sender domains.",
      "Maintain accurate SPF TXT records; avoid permissive all-inclusive mechanisms unless justified.",
      "not_tested",
      "AB-EX-04"
    ),
    make(
      "AB-EX-05",
      "DomainKeys Identified Mail (DKIM) enabled for Exchange Online sending domains.",
      "Rotate DKIM keys per Microsoft guidance; verify signing on outbound mail.",
      "not_tested",
      "AB-EX-05"
    ),
    make(
      "AB-EX-06",
      "DMARC policy published and monitored for organizational domains.",
      "Publish DMARC DNS records (align SPF/DKIM); progress policy from p=none → quarantine/reject as mature.",
      "not_tested",
      "AB-EX-06"
    ),
    make(
      "AB-EX-07",
      "Microsoft Defender for Office 365 preset / strict policies (Safe Links, Safe Attachments, anti-phishing, anti-spoof).",
      "Apply Standard or Strict preset where appropriate; minimize conflicting duplicate policies and exemptions.",
      "not_tested",
      "AB-EX-07"
    ),
    make(
      "AB-EX-08",
      "Anti-spam policies reviewed and consolidated where overlapping exemptions reduce effectiveness.",
      "Rationalize priority order; document allowed exceptions; align with business mail flows.",
      "not_tested",
      "AB-EX-08"
    ),
    make(
      "AB-EX-09",
      "Anti-phishing policies threshold and impersonation protection tuned to organizational risk.",
      "Configure mailbox intelligence, spoof intelligence, safety tips; review detected campaigns.",
      "not_tested",
      "AB-EX-09"
    ),
    make(
      "AB-EX-10",
      "Threat protection scanning / Safe Documents where licensed.",
      "Enable protections consistent with subscription; validate in Safe Attachments / Explorer.",
      "not_tested",
      "AB-EX-10"
    ),
    make(
      "AB-EX-11",
      "Anti-malware policy for Exchange Online (strict preset where applicable).",
      "Ensure malware detection action is block/quarantine; monitor malware detections.",
      "not_tested",
      "AB-EX-11"
    ),
    make(
      "AB-EX-12",
      "Anti-spoofing and impersonation controls for critical users (VIP mailboxes).",
      "Define impersonation protection for executives and finance; tune intelligence-based impersonation.",
      "not_tested",
      "AB-EX-12"
    ),
    make(
      "AB-EX-13",
      "Safe Links policies for Office apps and email (strict preset when licensed).",
      "Enable time-of-click protection; block/track URLs; integrate Teams if in scope.",
      "not_tested",
      "AB-EX-13"
    ),
    make(
      "AB-EX-14",
      "Safe Attachments policy (dynamic delivery / block / monitoring modes per rollout).",
      "Choose modes per risk; validate in Threat Explorer; reduce blanket exclusions.",
      "not_tested",
      "AB-EX-14"
    ),
    make(
      "AB-EX-15",
      "Policy overlap review: multiple Defender for Office 365 policies with conflicting exemptions.",
      "Consolidate policies; document precedence; remove redundant rules causing gaps.",
      "not_tested",
      "AB-EX-15"
    ),
    make(
      "AB-IG-01",
      "Data Loss Prevention (DLP) for M365 workloads (assessment: optional / not configured).",
      "Define sensitive info types; deploy DLP policies for Exchange, SharePoint, OneDrive, Teams as licensed.",
      "not_tested",
      "AB-IG-01"
    ),
    make(
      "AB-IG-02",
      "Sharing and access alerts for suspicious activity (assessment: not configured).",
      "Configure alerts in Purview / Defender for unusual sharing or mass downloads.",
      "not_tested",
      "AB-IG-02"
    ),
    make(
      "AB-IG-03",
      "Communication Compliance policies where organizational policy requires supervised communications review.",
      "Implement supervised communications workflows per HR/legal guidance.",
      "not_tested",
      "AB-IG-03"
    ),
    make(
      "AB-IG-04",
      "Retention policies for OneDrive, SharePoint, and Exchange (assessment: not configured).",
      "Publish retention labels/policies aligned with legal hold and records management requirements.",
      "not_tested",
      "AB-IG-04"
    ),
    make(
      "AB-IG-05",
      "Microsoft Defender for Cloud Apps (optional Cloud Access Security) where licensed.",
      "Connect SaaS apps; monitor OAuth apps; apply session policies for sanctioned apps.",
      "not_tested",
      "AB-IG-05"
    ),
    make(
      "AB-TM-01",
      "Teams governance: control who can create teams / Microsoft 365 groups.",
      "Use group creation policy, dynamic groups, or approval workflows for new Teams.",
      "not_tested",
      "AB-TM-01"
    ),
    make(
      "AB-TM-02",
      "Guest access settings aligned with risk (external collaboration in Teams).",
      "Configure guest permissions, review guest lifecycle; integrate with access reviews.",
      "not_tested",
      "AB-TM-02"
    ),
    make(
      "AB-TM-03",
      "External chat and federation policies for Teams.",
      "Restrict external access where required; allowlist/blocklist domains as appropriate.",
      "not_tested",
      "AB-TM-03"
    ),
    make(
      "AB-TM-04",
      "Meeting policies and settings (who can present, lobby, recording).",
      "Apply meeting defaults for internal vs external; enforce lobby for external joins where needed.",
      "not_tested",
      "AB-TM-04"
    ),
    make(
      "AB-TM-05",
      "Messaging policies (edit/delete, chat permissions).",
      "Baseline messaging policy for user types; restrict risky features for guests if needed.",
      "not_tested",
      "AB-TM-05"
    ),
    make(
      "AB-TM-06",
      "Teams Update policies for supported clients.",
      "Ensure clients stay within supported versions; ring deployments as appropriate.",
      "not_tested",
      "AB-TM-06"
    ),
    make(
      "AB-TM-07",
      "Meeting join and lobby policies for sensitive meetings.",
      "Require lobby for external or anonymous users; disable bypass for high-risk scenarios.",
      "not_tested",
      "AB-TM-07"
    ),
    make(
      "AB-OD-01",
      "OneDrive for Business external sharing level matches security policy (sample: Anyone links configured — validate business need).",
      "Reduce link types to specific people or organization-only where possible; use DLP and CA for downloads.",
      "not_tested",
      "AB-OD-01"
    ),
    make(
      "AB-DS-01",
      "Data Loss Prevention implementation for sensitive data classes across M365.",
      "Coordinate with AB-IG-01; validate policy hits and user education.",
      "not_tested",
      "AB-DS-01"
    ),
    make(
      "AB-DS-02",
      "Retention for OneDrive, SharePoint, Exchange (records / disposition).",
      "Align with AB-IG-04; ensure legal hold processes documented.",
      "not_tested",
      "AB-DS-02"
    ),
    make(
      "AB-AS-01",
      "Endpoint Application Guard / isolation for risky applications (where endpoint stack supports).",
      "Deploy Defender for Endpoint Application Guard policies where Windows clients are managed.",
      "not_tested",
      "AB-AS-01"
    ),
    make(
      "AB-AS-02",
      "Monitor user behavior and application control for shadow IT / risky OAuth consent.",
      "Use Defender for Cloud Apps; review OAuth apps; restrict user consent where appropriate.",
      "not_tested",
      "AB-AS-02"
    ),
    make(
      "AB-LC-01",
      "License alignment for advanced identity and security controls (assessment cites EMS E5 / M365 E5 class capabilities).",
      "Evaluate EMS E5 / Microsoft 365 E5 for Entra ID P2, Defender for Endpoint integration, advanced Purview and Defender for Office 365 features.",
      "not_tested",
      "AB-LC-01"
    ),
    make(
      "AB-LC-02",
      "Inventory current Microsoft 365 SKUs and map features to security requirements.",
      "Maintain license assignment report; right-size SKUs to roles requiring advanced protection.",
      "not_tested",
      "AB-LC-02"
    ),
    make(
      "AB-CA-01",
      "Conditional Access baseline: organization has enforceable CA policies in place.",
      "Maintain documented CA policy set; test in report-only before breaking changes.",
      "ca-baseline",
      "AB-CA-01"
    ),
    make(
      "AB-ORG-01",
      "Tenant directory readable for assessment automation (visibility into organization context).",
      "Ensure Graph permissions for organization read for tooling and governance exports.",
      "tenant-visibility",
      "AB-ORG-01"
    ),
    make(
      "AB-ID-12",
      "User consent to third-party applications is disabled or restricted to admin-approved low-risk apps.",
      "Set user consent settings in Entra ID → Enterprise applications → Consent and permissions. Disable or restrict to verified publisher low-risk apps. Enable admin consent workflow so users can request access.",
      "cis-user-consent",
      "CIS-5.1.5.1"
    ),
    make(
      "AB-ID-13",
      "Admin consent request workflow is enabled so users have a governed path to request app access.",
      "Enable the admin consent request workflow in Entra → Enterprise applications → Admin consent requests. Assign reviewers and set notification and expiry options.",
      "cis-admin-consent-workflow",
      "CIS-5.1.5.2"
    ),
    make(
      "AB-ID-14",
      "Guest user access permissions are restricted to prevent directory enumeration by external users.",
      "In Entra ID → External Identities → External collaboration settings, set guest access to 'Guest users have limited access' or 'Guest users have restricted access'. Review guest lifecycle and access reviews.",
      "cis-guest-access",
      "CIS-5.1.6.2"
    ),
    make(
      "AB-ID-15",
      "Non-admin users are restricted from registering applications in the tenant.",
      "In Entra ID → User settings → App registrations, set 'Users can register applications' to No. For delegated registration use cases, assign a security group for app owners.",
      "cis-user-app-restriction",
      "CIS-1.3.4"
    ),
    make(
      "AB-ID-16",
      "Non-admin users are restricted from creating new Azure AD / Entra tenants.",
      "In Entra ID → User settings, enable 'Restrict non-admin users from creating tenants' to prevent data exfiltration via rogue tenant creation.",
      "cis-tenant-creation",
      "CIS-5.1.2.3"
    ),
    make(
      "AB-EX-DKIM",
      "DKIM signing is enabled for all Exchange Online sending domains (CIS 2.1.9).",
      "In Microsoft 365 Defender → Email & Collaboration → Policies & rules → Threat policies → DKIM, enable DKIM for every verified domain. Rotate selector2 key annually and verify signing with MXToolbox or similar.",
      "cis-dkim",
      "CIS-2.1.9"
    ),
    make(
      "AB-AUDIT-01",
      "Microsoft 365 unified audit log search is enabled for all workloads.",
      "In Microsoft Purview compliance portal → Audit, confirm recording is active. Extend retention to 1 year (E3+) or 10 years (E5 / add-on). Enable per-mailbox auditing for Exchange with Set-Mailbox -AuditEnabled $true.",
      "cis-audit-log",
      "CIS-3.1.1"
    ),
  ];
}

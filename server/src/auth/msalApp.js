import { ConfidentialClientApplication } from "@azure/msal-node";

const clientId = process.env.AZURE_CLIENT_ID;
const clientSecret = process.env.AZURE_CLIENT_SECRET;

// AZURE_TENANT_ID is optional for multi-tenant deployments.
// Set it only if you want to restrict sign-in to a single tenant.
// Leave it unset (or set to "organizations") for any Microsoft work/school account.
const tenantId = process.env.AZURE_TENANT_ID;

export function getGraphScopes() {
  const raw = process.env.GRAPH_SCOPES || "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function createMsalClient() {
  if (!clientId || !clientSecret) {
    throw new Error("Missing AZURE_CLIENT_ID or AZURE_CLIENT_SECRET");
  }
  // Use a specific tenant when AZURE_TENANT_ID is set; otherwise allow any
  // Microsoft work/school account (multi-tenant).
  const authority =
    tenantId && tenantId !== "organizations"
      ? `https://login.microsoftonline.com/${tenantId}`
      : "https://login.microsoftonline.com/organizations";

  return new ConfidentialClientApplication({
    auth: {
      clientId,
      authority,
      clientSecret,
    },
  });
}

export function getRedirectUri() {
  return process.env.OAUTH_REDIRECT_URI || "http://localhost:4000/api/auth/callback";
}

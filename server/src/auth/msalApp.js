import { ConfidentialClientApplication } from "@azure/msal-node";

const tenantId = process.env.AZURE_TENANT_ID;
const clientId = process.env.AZURE_CLIENT_ID;
const clientSecret = process.env.AZURE_CLIENT_SECRET;

export function getGraphScopes() {
  const raw = process.env.GRAPH_SCOPES || "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function createMsalClient() {
  if (!tenantId || !clientId || !clientSecret) {
    throw new Error("Missing AZURE_TENANT_ID, AZURE_CLIENT_ID, or AZURE_CLIENT_SECRET");
  }
  return new ConfidentialClientApplication({
    auth: {
      clientId,
      authority: `https://login.microsoftonline.com/${tenantId}`,
      clientSecret,
    },
  });
}

export function getRedirectUri() {
  return process.env.OAUTH_REDIRECT_URI || "http://localhost:4000/api/auth/callback";
}

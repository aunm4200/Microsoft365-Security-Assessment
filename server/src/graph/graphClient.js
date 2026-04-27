import { Client } from "@microsoft/microsoft-graph-client";
import { createMsalClient, getGraphScopes } from "../auth/msalApp.js";

/**
 * Build a Graph client for the signed-in user using the cached refresh token / account.
 * @param {import("express").Request} req
 */
export async function getGraphClientForRequest(req) {
  const account = req.session?.msalAccount;
  const tokenCache = req.session?.tokenCache;
  if (!account || !tokenCache) {
    return null;
  }

  const pca = createMsalClient();
  pca.getTokenCache().deserialize(tokenCache);

  const authProvider = {
    getAccessToken: async () => {
      const scopes = getGraphScopes().filter((s) => !["openid", "profile", "offline_access"].includes(s));
      const result = await pca.acquireTokenSilent({
        account,
        scopes,
        forceRefresh: false,
      });
      return result.accessToken;
    },
  };

  return Client.initWithMiddleware({ authProvider });
}

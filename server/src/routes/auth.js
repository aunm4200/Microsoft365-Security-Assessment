import { Router } from "express";
import { randomBytes } from "node:crypto";
import { createMsalClient, getGraphScopes, getRedirectUri } from "../auth/msalApp.js";

export const authRouter = Router();

const clientOrigin = () => process.env.CLIENT_ORIGIN || "http://localhost:5173";

/** Redirect to the frontend with a generic error param (never expose MSAL internals). */
function redirectWithError(res, code) {
  res.redirect(`${clientOrigin()}/login?error=${encodeURIComponent(code)}`);
}

authRouter.get("/login", async (req, res) => {
  try {
    const pca = createMsalClient();
    const scopes = getGraphScopes();

    // CSRF protection: store a random state nonce in the session and require
    // it back from the identity provider on the callback.
    const state = randomBytes(16).toString("hex");
    req.session.oauthState = state;
    // Save the session so the state is written before we redirect.
    await new Promise((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())));

    const url = await pca.getAuthCodeUrl({
      scopes,
      redirectUri: getRedirectUri(),
      state,
      // Do NOT force prompt:"consent" — AAD will prompt for consent only when
      // needed.  Forcing it on every login is bad UX and breaks re-auth flows.
    });
    res.redirect(url);
  } catch {
    redirectWithError(res, "login_failed");
  }
});

authRouter.get("/callback", async (req, res) => {
  // CSRF: validate state nonce
  const returnedState = req.query.state;
  const expectedState = req.session.oauthState;
  delete req.session.oauthState;

  if (!returnedState || returnedState !== expectedState) {
    return redirectWithError(res, "state_mismatch");
  }

  // AAD error response (e.g. user cancelled, admin consent required)
  if (req.query.error) {
    const errorCode = String(req.query.error);
    // If the org hasn't granted admin consent yet, redirect the user to the
    // admin consent endpoint so they (or an admin) can grant it.
    if (
      errorCode === "interaction_required" ||
      String(req.query.error_description || "").includes("AADSTS65001")
    ) {
      const pca = createMsalClient();
      const adminConsentUrl =
        `https://login.microsoftonline.com/organizations/adminconsent` +
        `?client_id=${encodeURIComponent(process.env.AZURE_CLIENT_ID || "")}` +
        `&redirect_uri=${encodeURIComponent(getRedirectUri())}` +
        `&state=${encodeURIComponent(returnedState)}`;
      return res.redirect(adminConsentUrl);
    }
    return redirectWithError(res, "auth_error");
  }

  const code = req.query.code;
  if (!code || typeof code !== "string") {
    return redirectWithError(res, "missing_code");
  }

  try {
    const pca = createMsalClient();
    const tokenResponse = await pca.acquireTokenByCode({
      code,
      scopes: getGraphScopes(),
      redirectUri: getRedirectUri(),
    });

    req.session.msalAccount = tokenResponse.account;
    req.session.tokenCache = pca.getTokenCache().serialize();

    res.redirect(`${clientOrigin()}/dashboard`);
  } catch (e) {
    // Log server-side for debugging; never send MSAL internals to the browser.
    console.error("[auth] token exchange failed:", e?.message);
    redirectWithError(res, "token_exchange_failed");
  }
});

authRouter.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

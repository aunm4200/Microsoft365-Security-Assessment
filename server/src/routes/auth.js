import { Router } from "express";
import { createMsalClient, getGraphScopes, getRedirectUri } from "../auth/msalApp.js";

export const authRouter = Router();

authRouter.get("/login", async (req, res) => {
  try {
    const pca = createMsalClient();
    const scopes = getGraphScopes();
    const url = await pca.getAuthCodeUrl({
      scopes,
      redirectUri: getRedirectUri(),
      prompt: "consent",
    });
    res.redirect(url);
  } catch (e) {
    res.status(500).json({ error: e?.message || "Login failed to start" });
  }
});

authRouter.get("/callback", async (req, res) => {
  const code = req.query.code;
  if (!code || typeof code !== "string") {
    return res.status(400).json({ error: "Missing authorization code" });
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

    const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
    res.redirect(`${clientOrigin}/dashboard`);
  } catch (e) {
    res.status(500).send(e?.message || "Token exchange failed");
  }
});

authRouter.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

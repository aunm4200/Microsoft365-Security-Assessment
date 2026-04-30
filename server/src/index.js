import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import session from "express-session";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { authRouter } from "./routes/auth.js";
import { apiRouter } from "./routes/api.js";

const app = express();

const _port = process.env.PORT;
const port = _port ? Number.parseInt(_port, 10) : 4000;
if (Number.isNaN(port) || port < 1) {
  throw new Error(`Invalid PORT: ${process.env.PORT ?? "(unset)"}`);
}

const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const __dirname = dirname(fileURLToPath(import.meta.url));
const clientDist = join(__dirname, "../../client/dist");

// ── Security headers (Helmet) ────────────────────────────────────────────────
// Helmet sets sensible HTTP headers (X-Frame-Options, HSTS, CSP, etc.).
// We loosen CSP just enough for the SPA: same-origin scripts/styles, plus
// login.microsoftonline.com for the MSAL redirect.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: [
          "'self'",
          "https://login.microsoftonline.com",
          "https://graph.microsoft.com",
        ],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    // HSTS — only enforce in production where TLS is guaranteed
    strictTransportSecurity: process.env.NODE_ENV === "production"
      ? { maxAge: 31536000, includeSubDomains: true }
      : false,
  })
);

// ── CORS ─────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
  })
);

app.use(express.json({ limit: "256kb" }));

// ── Sessions ─────────────────────────────────────────────────────────────────
app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev-only-change-me",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000,
    },
  })
);

// ── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/auth", authRouter);
app.use("/api", apiRouter);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// ── Static client (production) ───────────────────────────────────────────────
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(join(clientDist, "index.html"));
  });
}

// ── Global error handler ─────────────────────────────────────────────────────
// Catch any unhandled errors from async route handlers.
// Never leak stack traces or internal messages to clients.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error("[server] unhandled error:", err?.message || err);
  res.status(500).json({ error: "Internal server error" });
});

// ── Start ────────────────────────────────────────────────────────────────────
// Bind all interfaces: required on App Service / Linux (localhost-only fails health checks).
app.listen(port, "0.0.0.0", () => {
  console.log(`API listening on port ${port}`);
});

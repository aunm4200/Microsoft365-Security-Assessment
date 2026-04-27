import "dotenv/config";
import express from "express";
import cors from "cors";
import session from "express-session";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { authRouter } from "./routes/auth.js";
import { apiRouter } from "./routes/api.js";

const app = express();
// On App Service, PORT is set by the platform (often 8080). Do not set PORT=4000 in app settings; it
// can prevent the health probe from reaching the worker. Local dev: fall back to 4000.
const _port = process.env.PORT;
const port = _port
  ? Number.parseInt(_port, 10)
  : 4000;
if (Number.isNaN(port) || port < 1) {
  throw new Error(`Invalid PORT: ${process.env.PORT ?? "(unset)"}`);
}
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const __dirname = dirname(fileURLToPath(import.meta.url));
const clientDist = join(__dirname, "../../client/dist");

app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
  })
);
app.use(express.json());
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

app.use("/api/auth", authRouter);
app.use("/api", apiRouter);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(join(clientDist, "index.html"));
  });
}

// Bind all interfaces: required on App Service / Linux (localhost-only will fail health checks).
app.listen(port, "0.0.0.0", () => {
  console.log(`API listening on port ${port}`);
});

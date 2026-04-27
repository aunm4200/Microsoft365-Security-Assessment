import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import TestMatrixTable from "../components/TestMatrixTable.jsx";
import AssessmentRunProgress from "../components/AssessmentRunProgress.jsx";

const FW_KEY = "assessmentFrameworkId";

async function api(path, options) {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  return res.json();
}

/**
 * @param {ReadableStream<Uint8Array> | null} body
 */
async function readAssessmentStream(body, { onEvent }) {
  if (!body) throw new Error("No response body");
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) {
      buffer += decoder.decode(value, { stream: true });
    }
    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";
    for (const part of parts) {
      if (!part.trim()) continue;
      for (const line of part.split("\n")) {
        if (line.startsWith("data: ")) {
          try {
            onEvent(JSON.parse(line.slice(6)));
          } catch {
            // ignore
          }
        }
      }
    }
    if (done) break;
  }
}

export default function Dashboard() {
  const [, setSearchParams] = useSearchParams();
  const [me, setMe] = useState(null);
  const [authHint, setAuthHint] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [assessment, setAssessment] = useState(null);
  const [runState, setRunState] = useState("idle");
  const [phaseCurrent, setPhaseCurrent] = useState(0);
  const [phaseTotal, setPhaseTotal] = useState(8);
  const [phaseLabel, setPhaseLabel] = useState("");
  const [phaseMessage, setPhaseMessage] = useState("");

  const [catalog, setCatalog] = useState({ options: [], defaultFramework: "nist-csf" });
  const [frameworkId, setFrameworkId] = useState("nist-csf");

  useEffect(() => {
    let active = true;
    fetch("/api/frameworks")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setCatalog(d);
        const fromQuery = new URLSearchParams(window.location.search).get("framework");
        const fromSession = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(FW_KEY) : null;
        const id = (fromQuery || fromSession || d?.defaultFramework || "nist-csf").toLowerCase();
        if (d?.options?.some((o) => o.id === id)) {
          setFrameworkId(id);
        }
        if (fromQuery) {
          sessionStorage.setItem(FW_KEY, id);
          setSearchParams({}, { replace: true });
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [setSearchParams]);

  useEffect(() => {
    api("/api/me")
      .then(setMe)
      .catch(() => {
        setMe(null);
        setAuthHint("Not signed in. You can still run demo mode for UI and control-catalog testing.");
      })
      .finally(() => setLoading(false));
  }, []);

  const selectedMeta = catalog.options.find((f) => f.id === frameworkId) || { name: frameworkId, shortName: frameworkId };

  const onFrameworkChange = (e) => {
    const id = e.target.value;
    setFrameworkId(id);
    sessionStorage.setItem(FW_KEY, id);
    setAssessment(null);
  };

  const run = useCallback(async () => {
    setError(null);
    setAssessment(null);
    setRunState("running");
    setPhaseMessage("Preparing a read-only run against your tenant…");
    setPhaseCurrent(0);
    setPhaseLabel("Starting…");
    let streamFailed = false;
    try {
      const res = await fetch("/api/assessment/run?stream=1", {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ frameworkId }),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || res.statusText);
      }
      if (!res.body) throw new Error("No stream");

      let final = null;
      await readAssessmentStream(res.body, {
        onEvent: (ev) => {
          if (ev.type === "start") {
            if (ev.total) setPhaseTotal(ev.total);
            setPhaseMessage("Connecting to Microsoft Graph…");
          } else if (ev.type === "phase") {
            if (ev.total) setPhaseTotal(ev.total);
            if (ev.current != null) setPhaseCurrent(ev.current);
            setPhaseLabel(ev.label || ev.message || "—");
            setPhaseMessage(ev.message || `Covering: ${ev.label || ""}`);
          } else if (ev.type === "complete" && ev.result) {
            final = ev.result;
            setRunState("complete");
            if (ev.total != null) setPhaseTotal(ev.total);
            if (ev.current != null) setPhaseCurrent(ev.current);
            setPhaseMessage("All controls evaluated for the selected framework. See the table below.");
          } else if (ev.type === "error") {
            streamFailed = true;
            setRunState("error");
            setPhaseMessage(ev.message || "Unknown error");
            setError(ev.message || "Stream error");
          }
        },
      });
      if (streamFailed) {
        return;
      }
      if (final) {
        setAssessment(final);
        setRunState("complete");
      } else {
        setRunState("error");
        setError("Stream ended without a complete payload.");
        setPhaseMessage("Incomplete stream.");
      }
    } catch (e) {
      setRunState("error");
      setError(e?.message || String(e));
      setPhaseMessage(e?.message || "Run failed");
    }
  }, [frameworkId]);

  const runDemo = useCallback(async () => {
    setError(null);
    setAssessment(null);
    setRunState("running");
    setPhaseTotal(3);
    setPhaseCurrent(1);
    setPhaseLabel("Loading mock tenant data");
    setPhaseMessage("Demo mode: generating deterministic sample signals...");
    try {
      await new Promise((resolve) => setTimeout(resolve, 350));
      setPhaseCurrent(2);
      setPhaseLabel("Evaluating framework controls");
      const res = await fetch(`/api/assessment/mock?framework=${encodeURIComponent(frameworkId)}`);
      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || res.statusText);
      }
      const data = await res.json();
      setPhaseCurrent(3);
      setPhaseLabel("Completed");
      setPhaseMessage("Demo assessment complete.");
      setAssessment(data);
      setRunState("complete");
    } catch (e) {
      setRunState("error");
      setError(e?.message || String(e));
      setPhaseMessage("Demo run failed.");
    }
  }, [frameworkId]);

  if (loading) {
    return (
      <div className="skeleton-hero">
        <div className="skeleton bar" />
        <div className="skeleton line" />
      </div>
    );
  }

  return (
    <div className="dashboard">
      {error && <div className="banner error banner--float">{error}</div>}

      <header className="user-strip">
        <div>
          <h1 className="page-title">Security assessment</h1>
          {me ? (
            <p className="muted user-meta">
              {me.name || me.username} · {me.username}
            </p>
          ) : (
            <p className="muted user-meta">{authHint}</p>
          )}
          {catalog.options.length > 0 && (
            <div className="framework-picker">
              <label htmlFor="framework-select" className="framework-picker__label">
                Framework for this run
              </label>
              <select id="framework-select" className="framework-select" value={frameworkId} onChange={onFrameworkChange}>
                {catalog.options.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.shortName} — {f.name}
                  </option>
                ))}
              </select>
              <Link to="/" className="framework-picker__link">
                Change on home
              </Link>
            </div>
          )}
          <p className="framework-description muted small">{selectedMeta?.description}</p>
        </div>
        <div className="user-strip__action">
          {me ? (
            <button type="button" className="button button--primary" onClick={run} disabled={runState === "running"}>
              {runState === "running" ? "Assessment in progress…" : "Run assessment"}
            </button>
          ) : (
            <div className="stack">
              <button type="button" className="button button--primary" onClick={runDemo} disabled={runState === "running"}>
                {runState === "running" ? "Demo in progress…" : "Run demo assessment"}
              </button>
              <a className="linkish" href="/api/auth/login">
                Sign in with Microsoft
              </a>
            </div>
          )}
        </div>
      </header>

      <AssessmentRunProgress
        state={runState === "idle" && !assessment ? "idle" : runState}
        currentLabel={phaseLabel}
        current={phaseCurrent}
        total={phaseTotal}
        subMessage={phaseMessage}
        statusTitle={runState === "complete" ? "Completed" : runState === "running" ? "Running assessment" : undefined}
      />

      {assessment && runState === "complete" && (
        <>
          <p className="framework-banner">
            {assessment.framework?.name} · {assessment.summary?.totalControls ?? assessment.tests?.length} controls
          </p>
          <section className="summary-grid">
            <div className="summary-card score-card">
              <div className="summary-k">Posture score (heuristic)</div>
              <div className="summary-v score-n">{assessment.summary?.score ?? "—"}</div>
              <p className="summary-hint muted small">From Pass / Partial / Fail on controls with implemented automation (informational only).</p>
            </div>
            <div className="summary-card">
              <div className="summary-k">Pass</div>
              <div className="summary-v ok">{assessment.summary?.counts?.pass ?? 0}</div>
            </div>
            <div className="summary-card">
              <div className="summary-k">Partial</div>
              <div className="summary-v partial">{assessment.summary?.counts?.partial ?? 0}</div>
            </div>
            <div className="summary-card">
              <div className="summary-k">Fail</div>
              <div className="summary-v fail">{assessment.summary?.counts?.fail ?? 0}</div>
            </div>
            <div className="summary-card">
              <div className="summary-k">Not tested</div>
              <div className="summary-v skip">{assessment.summary?.counts?.not_tested ?? 0}</div>
              <p className="summary-hint muted small">Control listed but no automated check implemented yet.</p>
            </div>
            <div className="summary-card">
              <div className="summary-k">Skipped</div>
              <div className="summary-v skip">{assessment.summary?.counts?.skipped ?? 0}</div>
              <p className="summary-hint muted small">Automated check exists but API data/scope was unavailable.</p>
            </div>
          </section>
          {assessment.summary?.orgName && <p className="tenant-pill">Tenant: {assessment.summary.orgName}</p>}

          <section className="panel panel--bleed">
            <h2 className="section-title">Control matrix</h2>
            <p className="section-lede muted">
              <strong>Control #</strong> and reference are in the first column, then what the selected framework expects, what we
              observed from Microsoft Graph, and <strong>how to achieve it</strong> in Microsoft 365 / Entra. This is a read-only,
              heuristic view (not a certification).
            </p>
            <TestMatrixTable tests={assessment.tests} />
          </section>

          {assessment.rawSignalErrors?.length > 0 && (
            <section className="panel">
              <h2 className="section-title">Graph collection notes</h2>
              <p className="muted small">Some areas could not be read; those checks may show as Skipped or Partial.</p>
              <ul className="notes">
                {assessment.rawSignalErrors.map((e, i) => (
                  <li key={i}>
                    <strong>{e.label}</strong>: {e.message}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

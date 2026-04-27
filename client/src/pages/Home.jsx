import { useCallback, useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";

const FW_KEY = "assessmentFrameworkId";

export default function Home() {
  const [catalog, setCatalog] = useState({ options: [], defaultFramework: "nist-csf" });
  const [selected, setSelected] = useState(() => {
    if (typeof sessionStorage === "undefined") return "nist-csf";
    return sessionStorage.getItem(FW_KEY) || "nist-csf";
  });
  const navigate = useNavigate();

  useEffect(() => {
    fetch("/api/frameworks")
      .then((r) => r.json())
      .then((d) => {
        setCatalog(d);
        if (d?.defaultFramework && !sessionStorage.getItem(FW_KEY)) {
          setSelected(d.defaultFramework);
        }
      })
      .catch(() => setCatalog((c) => c));
  }, []);

  const pick = useCallback(
    (id) => {
      setSelected(id);
      sessionStorage.setItem(FW_KEY, id);
    },
    [setSelected]
  );

  const goDashboard = useCallback(() => {
    sessionStorage.setItem(FW_KEY, selected);
    navigate("/dashboard");
  }, [navigate, selected]);

  const current = catalog.options.find((f) => f.id === selected);

  return (
    <div className="home-landing">
      <section className="hero-block">
        <h1>Microsoft 365 security assessment</h1>
        <p className="lede">
          Read-only review of your tenant through Microsoft Graph. First choose a compliance or security <strong>framework</strong> so
          each control is phrased the way your auditors and teams expect, then sign in to run the assessment.
        </p>
      </section>

      <section className="panel home-fw-panel">
        <h2 className="home-fw-title">Choose a framework to assess against</h2>
        <p className="section-lede muted">Pick the mapping you need today — the same M365 technical checks are evaluated; labels and
          “what the rule requires” differ by framework. This is <strong>illustrative</strong> mapping, not a certification.</p>

        <div className="framework-grid" role="list">
          {catalog.options.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`framework-card ${selected === f.id ? "is-selected" : ""}`}
              onClick={() => pick(f.id)}
              role="listitem"
              aria-pressed={selected === f.id}
            >
              <span className="framework-card__name">{f.shortName}</span>
              <span className="framework-card__full">{f.name}</span>
              <p className="framework-card__desc">{f.description}</p>
            </button>
          ))}
        </div>

        {current && (
          <p className="framework-chosen">
            <strong>Selected:</strong> {current.name}
          </p>
        )}

        <div className="home-actions">
          <a className="button button--primary" href="/api/auth/login">
            Sign in with Microsoft
          </a>
          <p className="home-actions__hint muted small">After sign-in, your session continues to the dashboard. Already signed in? Open
            the dashboard to run the assessment with the framework above.</p>
          <div className="home-actions__row">
            <button type="button" className="button" onClick={goDashboard}>
              Open dashboard
            </button>
            <Link to="/dashboard" className="linkish">
              Dashboard only
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

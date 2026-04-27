/**
 * @param {object} props
 * @param {"idle"|"running"|"complete"|"error"} props.state
 * @param {string | null} props.currentLabel
 * @param {number} props.current
 * @param {number} props.total
 * @param {string | null} props.subMessage
 * @param {string | null} props.statusTitle
 */
export default function AssessmentRunProgress({ state, currentLabel, current, total, subMessage, statusTitle }) {
  const pct = total > 0 ? Math.min(100, ((current - 0.5) / total) * 100) : 0;
  if (state === "idle") return null;

  const title =
    state === "complete"
      ? (statusTitle ?? "Assessment complete")
      : state === "error"
        ? "Run ended with an error"
        : (statusTitle ?? "Running security assessment");

  return (
    <section className="progress-hero" aria-live="polite" aria-busy={state === "running"}>
      <div className="progress-hero__inner">
        <div className="progress-hero__icon" aria-hidden>
          {state === "complete" ? "✓" : state === "error" ? "!" : "◆"}
        </div>
        <div className="progress-hero__body">
          <h2 className="progress-hero__title">{title}</h2>
          {state === "running" && (
            <>
              <p className="progress-hero__line">{subMessage || "Querying Microsoft Graph in read-only mode; please wait."}</p>
              <p className="progress-hero__phase">{currentLabel || "—"}</p>
            </>
          )}
          {state === "complete" && <p className="progress-hero__line muted">{subMessage || "All phases finished. Results are below."}</p>}
          {state === "error" && <p className="progress-hero__line err">{subMessage || "Check permissions and try again."}</p>}
        </div>
        <div className="progress-dial" aria-label="Progress through assessment phases">
          {state === "running" && (
            <>
              <div className="progress-dial__text">
                Phase {current} of {total}
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </>
          )}
          {state === "complete" && (
            <div className="progress-dial__text progress-dial__text--ok">
              {total} phases
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

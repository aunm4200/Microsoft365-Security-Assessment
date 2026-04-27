function OutcomePill({ outcome, label }) {
  const o = (outcome || "").toLowerCase();
  return <span className={`pill pill--${o}`}>{label || outcome}</span>;
}

export default function TestMatrixTable({ tests }) {
  if (!tests?.length) return null;
  return (
    <div className="table-wrap">
      <table className="matrix">
        <thead>
          <tr>
            <th className="col-ctrl">Control #</th>
            <th className="col-req">What the rule requires</th>
            <th className="col-now">Current state (tenant)</th>
            <th className="col-how">How to achieve it</th>
            <th className="col-pill" aria-label="Result">
              Result
            </th>
          </tr>
        </thead>
        <tbody>
          {tests.map((t, i) => (
            <tr key={`${t.controlRef}-${i}`} className={`tr-outcome tr-outcome--${(t.outcome || "").toLowerCase()}`}>
              <td className="td-ctrl">
                <div className="control-num">{i + 1}</div>
                <code className="control-ref" title="Framework reference (not a legal guarantee)">
                  {t.controlRef}
                </code>
                <div className="maester-pill" title="Internal M365 test correlation">
                  {t.maesterId}
                </div>
              </td>
              <td className="td-req">{t.requirement}</td>
              <td className="td-state">{t.currentState}</td>
              <td className="td-how">{t.howToAchieve}</td>
              <td className="td-pill">
                <OutcomePill outcome={t.outcome} label={t.statusLabel} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { percent } from "../lib/format";

export function ProgressBar({ raised = 0, goal = 1, tone = "brand", className = "", label = true }) {
  const value = percent(raised, goal);
  const reached = Number(goal) > 0 && Number(raised) >= Number(goal);
  const width = Math.min(100, Math.max(0, value));
  const toneClass = tone === "success" ? "is-success" : tone === "muted" ? "is-muted" : "";
  return (
    <div className={`progress ${toneClass} ${className}`}>
      <div className="progress__track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)}>
        <div className="progress__fill" style={{ width: `${width}%` }} />
      </div>
      {label && (
        <div className="progress__meta">
          <strong>{value}%</strong>
          <span>{reached ? "goal reached" : "funded"}</span>
        </div>
      )}
    </div>
  );
}

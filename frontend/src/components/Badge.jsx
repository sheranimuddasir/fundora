export function Badge({ children, tone = "muted", className = "", dot = false }) {
  return (
    <span className={`badge badge--${tone} ${className}`}>
      {dot && <span className="badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status, goalReached = false }) {
  const map = {
    active: { tone: "brand", label: "Live" },
    goal_reached: { tone: "success", label: "Goal reached" },
    funded: { tone: "success", label: "Funded" },
    failed: { tone: "danger", label: "Not funded" },
    draft: { tone: "muted", label: "Draft" },
    pledged: { tone: "brand", label: "Pledged" },
    collected: { tone: "success", label: "Collected" },
    cancelled: { tone: "muted", label: "Cancelled" }
  };
  const key = goalReached && (status === "active" || status === "funded") ? "goal_reached" : status;
  const item = map[key] || { tone: "muted", label: status || "Unknown" };
  return (
    <Badge tone={item.tone} dot>
      {item.label}
    </Badge>
  );
}

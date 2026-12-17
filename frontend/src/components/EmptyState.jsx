import { Link } from "react-router-dom";

export function EmptyState({ icon: Icon, title, text, action, actionTo, actionLabel, children, compact = false }) {
  return (
    <div className={`empty-state ${compact ? "empty-state--compact" : ""}`}>
      {Icon && (
        <span className="empty-state__icon">
          <Icon size={24} />
        </span>
      )}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action || actionTo ? (
        action || (
          <Link to={actionTo} className="btn btn--primary">
            {actionLabel}
          </Link>
        )
      ) : null}
      {children}
    </div>
  );
}

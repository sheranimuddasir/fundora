export function StatCard({ icon: Icon, label, value, hint, tone = "brand", trend }) {
  return (
    <article className={`stat-card stat-card--${tone}`}>
      <div className="stat-card__top">
        {Icon && (
          <span className="stat-card__icon">
            <Icon size={18} />
          </span>
        )}
        {trend && <span className="stat-card__trend">{trend}</span>}
      </div>
      <strong className="stat-card__value">{value}</strong>
      <span className="stat-card__label">{label}</span>
      {hint && <span className="stat-card__hint">{hint}</span>}
    </article>
  );
}

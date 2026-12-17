export function ProjectCardSkeleton() {
  return (
    <article className="project-card skeleton-card" aria-hidden="true">
      <div className="skeleton skeleton-card__cover" />
      <div className="skeleton-card__body">
        <div className="skeleton skeleton-line skeleton-line--sm" />
        <div className="skeleton skeleton-line skeleton-line--lg" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line skeleton-line--sm" />
        <div className="skeleton skeleton-progress" />
      </div>
    </article>
  );
}

export function FeedSkeleton({ count = 6 }) {
  return (
    <div className="project-grid">
      {Array.from({ length: count }, (_, index) => (
        <ProjectCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="container page-section" aria-hidden="true">
      <div className="skeleton skeleton-line skeleton-line--sm" />
      <div className="detail-skeleton">
        <div>
          <div className="skeleton skeleton-detail-cover" />
          <div className="skeleton skeleton-line skeleton-line--lg" style={{ marginTop: 28 }} />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line" />
        </div>
        <div className="skeleton skeleton-detail-side" />
      </div>
    </div>
  );
}

export function PageLoader({ label = "Loading Fundora…" }) {
  return (
    <div className="page-loader">
      <span className="loader-orbit">
        <span />
      </span>
      <p>{label}</p>
    </div>
  );
}

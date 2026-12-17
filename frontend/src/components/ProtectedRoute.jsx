import { LockKeyhole } from "lucide-react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { PageLoader } from "./Skeletons";

export function ProtectedRoute({ children, roles }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <PageLoader label="Checking your account…" />;
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    // Explorers who try to open a creator page go straight to onboarding.
    if (roles.includes("creator") && user.role === "explorer") {
      return <Navigate to="/start" replace />;
    }
    return (
      <div className="container page-section">
        <div className="forbidden-card">
          <span className="forbidden-card__icon">
            <LockKeyhole size={26} />
          </span>
          <p className="eyebrow">Not available for your account</p>
          <h1>This area is for {roles.join(" or ")} accounts.</h1>
          <p>
            You are signed in as <strong>{user.name}</strong>. Head back to the explore feed, or open the dashboard that
            matches your role.
          </p>
          <div className="button-row">
            <Link to="/explore" className="btn btn--primary">
              Explore campaigns
            </Link>
            <Link to="/" className="btn btn--ghost">
              Go home
            </Link>
          </div>
        </div>
      </div>
    );
  }
  return children;
}

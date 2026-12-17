import { ArrowLeft, BadgeCheck, ShieldCheck, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "./Logo";

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <div className="auth-panel">
        <div className="auth-panel__top">
          <Logo height={28} />
          <Link to="/explore" className="back-link">
            <ArrowLeft size={15} /> Back to explore
          </Link>
        </div>
        <div className="auth-panel__form">
          <h1>{title}</h1>
          {subtitle && <p className="auth-panel__subtitle">{subtitle}</p>}
          {children}
        </div>
        {footer && <div className="auth-panel__footer">{footer}</div>}
      </div>

      <aside className="auth-aside">
        <div className="auth-aside__brand">
          <Logo variant="light" height={30} />
          <span>Ideas worth backing.</span>
        </div>
        <div className="auth-aside__copy">
          <h2>Fund the thing you wish existed.</h2>
          <ul className="auth-aside__list">
            <li>
              <BadgeCheck size={17} /> Save campaigns and track every pledge
            </li>
            <li>
              <TrendingUp size={17} /> Follow progress through creator updates
            </li>
            <li>
              <ShieldCheck size={17} /> Charged only when a campaign reaches its goal
            </li>
          </ul>
        </div>
        <div className="auth-aside__footer">
          <Link to="/how-it-works">How Fundora works</Link>
          <Link to="/explore">Browse campaigns</Link>
        </div>
      </aside>
    </div>
  );
}

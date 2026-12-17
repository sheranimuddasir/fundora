import {
  Bookmark,
  Compass,
  FolderKanban,
  HandCoins,
  LayoutDashboard,
  ShieldCheck
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const CREATOR_NAV = [
  { to: "/studio", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/studio/campaigns", label: "My campaigns", icon: FolderKanban },
  { to: "/pledges", label: "My pledges", icon: HandCoins },
  { to: "/saved", label: "Saved", icon: Bookmark }
];

const ADMIN_NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin?view=reports", label: "All reports", icon: ShieldCheck },
  { to: "/saved", label: "Saved", icon: Bookmark },
  { to: "/explore", label: "Explore", icon: Compass }
];

export function DashboardShell({ variant = "creator", title, subtitle, actions, children, eyebrow }) {
  const location = useLocation();
  const nav = variant === "admin" ? ADMIN_NAV : CREATOR_NAV;

  function isActive(item) {
    if (item.to === "/admin") {
      return location.pathname === "/admin" && !location.search.includes("view=reports");
    }
    if (item.to.includes("?")) {
      const [path, query] = item.to.split("?");
      if (location.pathname !== path) return false;
      const want = new URLSearchParams(query);
      const have = new URLSearchParams(location.search);
      for (const [key, value] of want) {
        if (have.get(key) !== value) return false;
      }
      return true;
    }
    if (item.end) return location.pathname === item.to;
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  }

  return (
    <div className="dashboard-shell container">
      <aside className="dashboard-sidebar">
        <nav className="dashboard-nav" aria-label={variant === "admin" ? "Admin navigation" : "Creator navigation"}>
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={isActive(item) ? "is-active" : ""}
              aria-current={isActive(item) ? "page" : undefined}
            >
              <item.icon size={17} />
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h1>{title}</h1>
            {subtitle && <p className="dashboard-header__subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="dashboard-header__actions">{actions}</div>}
        </header>
        {children}
      </main>
    </div>
  );
}

import {
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  Compass,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  X
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLockBody } from "../lib/useFetch";
import { Avatar } from "./Avatar";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";

export function Navbar() {
  const { user, isAuthed, isAdmin, isCreator, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  useLockBody(mobileOpen);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onClick = (event) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  function search(value) {
    navigate(value ? `/explore?q=${encodeURIComponent(value)}` : "/explore");
  }

  function handleLogout() {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    navigate("/", { replace: true });
  }

  return (
    <>
      <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
        <div className="container header__inner">
          <Logo height={27} />

          <nav className="header__nav" aria-label="Main navigation">
            <NavLink to="/explore" className={({ isActive }) => `nav-link ${isActive ? "is-active" : ""}`}>
              Explore
            </NavLink>
            <NavLink to="/how-it-works" className={({ isActive }) => `nav-link ${isActive ? "is-active" : ""}`}>
              How it works
            </NavLink>
          </nav>

          <div className="header__search">
            <SearchBar size="sm" onSearch={search} placeholder="Search Fundora" showButton={false} />
          </div>

          <div className="header__actions">
            {!isAuthed ? (
              <>
                <Link to="/login" className="btn btn--ghost btn--sm header__login">
                  Log in
                </Link>
                <Link to="/start" className="btn btn--primary btn--sm header__start">
                  Start a project
                </Link>
              </>
            ) : (
              <>
                {!isAdmin && (
                  <Link to="/start" className="btn btn--primary btn--sm header__start">
                    <Plus size={15} /> Start a project
                  </Link>
                )}
                <div className="user-menu" ref={menuRef}>
                  <button
                    type="button"
                    className={`user-menu__trigger ${menuOpen ? "is-open" : ""}`}
                    onClick={() => setMenuOpen((open) => !open)}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                  >
                    <Avatar name={user.name} src={user.profile?.avatarUrl} size={34} />
                    <span className="user-menu__name">{user.name.split(" ")[0]}</span>
                    <ChevronDown size={14} className="user-menu__chevron" />
                  </button>
                  {menuOpen && (
                    <div className="user-menu__panel" role="menu">
                      <div className="user-menu__head">
                        <Avatar name={user.name} src={user.profile?.avatarUrl} size={42} />
                        <div>
                          <strong>{user.name}</strong>
                          <span>{user.email}</span>
                        </div>
                      </div>
                      <div className="user-menu__links">
                        {isAdmin && (
                          <Link to="/admin" role="menuitem">
                            <ShieldCheck size={16} /> Admin console
                          </Link>
                        )}
                        {isCreator && (
                          <Link to="/studio" role="menuitem">
                            <LayoutDashboard size={16} /> Creator studio
                          </Link>
                        )}
                        {!isAdmin && (
                          <Link to="/pledges" role="menuitem">
                            <HandCoins size={16} /> My pledges
                          </Link>
                        )}
                        <Link to="/saved" role="menuitem">
                          <Bookmark size={16} /> Saved projects
                        </Link>
                        {user.role === "explorer" && (
                          <Link to="/start" role="menuitem">
                            <Compass size={16} /> Become a creator
                          </Link>
                        )}
                      </div>
                      <button type="button" className="user-menu__logout" onClick={handleLogout} role="menuitem">
                        <LogOut size={16} /> Log out
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
            <button
              type="button"
              className="icon-btn header__burger"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={21} />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="mobile-drawer__overlay" onClick={() => setMobileOpen(false)} />
          <div className="mobile-drawer__panel">
            <div className="mobile-drawer__head">
              <Logo height={26} />
              <button type="button" className="icon-btn" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X size={21} />
              </button>
            </div>

            <SearchBar
              size="md"
              onSearch={(value) => {
                setMobileOpen(false);
                search(value);
              }}
              placeholder="Search campaigns"
              showButton={false}
            />

            <nav className="mobile-drawer__nav">
              <Link to="/explore">
                <Compass size={18} /> Explore
              </Link>
              <Link to="/how-it-works">
                <ArrowUpRight size={18} /> How it works
              </Link>
              {isAuthed && (
                <Link to="/saved">
                  <Bookmark size={18} /> Saved projects
                </Link>
              )}
              {isCreator && (
                <Link to="/studio">
                  <LayoutDashboard size={18} /> Creator studio
                </Link>
              )}
              {isAdmin && (
                <Link to="/admin">
                  <ShieldCheck size={18} /> Admin console
                </Link>
              )}
            </nav>

            <div className="mobile-drawer__footer">
              {!isAuthed ? (
                <>
                  <Link to="/login" className="btn btn--ghost btn--block">
                    Log in
                  </Link>
                  <Link to="/register" className="btn btn--primary btn--block">
                    Create account
                  </Link>
                  <Link to="/start" className="btn btn--soft btn--block">
                    Start a project
                  </Link>
                </>
              ) : (
                <>
                  <div className="mobile-drawer__user">
                    <Avatar name={user.name} src={user.profile?.avatarUrl} size={38} />
                    <strong>{user.name}</strong>
                  </div>
                  {!isAdmin && (
                    <Link to="/pledges" className="btn btn--ghost btn--block">
                      My pledges
                    </Link>
                  )}
                  {!isAdmin && (
                    <Link to="/start" className="btn btn--primary btn--block">
                      <Plus size={16} /> Start a project
                    </Link>
                  )}
                  <button type="button" className="btn btn--ghost btn--block" onClick={handleLogout}>
                    <LogOut size={16} /> Log out
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

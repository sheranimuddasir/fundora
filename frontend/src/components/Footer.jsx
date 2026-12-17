import { Link } from "react-router-dom";
import { CATEGORIES } from "../lib/constants";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer__top">
        <div className="footer__brand">
          <Logo variant="light" height={30} />
          <p>
            Fundora is where bold ideas meet the people who back them. Discover independent projects, meet the makers,
            and help bring something remarkable to life.
          </p>
        </div>

        <div className="footer__col">
          <h4>Explore</h4>
          <Link to="/explore">All campaigns</Link>
          <Link to="/explore?sort=newest">New this week</Link>
          <Link to="/explore?sort=ending">Ending soon</Link>
          <Link to="/explore?status=funded">Recently funded</Link>
          <Link to="/#categories">Browse categories</Link>
        </div>

        <div className="footer__col">
          <h4>Categories</h4>
          {CATEGORIES.slice(0, 5).map((category) => (
            <Link key={category.slug} to={`/category/${category.slug}`}>
              {category.name}
            </Link>
          ))}
        </div>

        <div className="footer__col">
          <h4>Get started</h4>
          <Link to="/start">Start a project</Link>
          <Link to="/register">Create an account</Link>
          <Link to="/login">Log in</Link>
          <Link to="/how-it-works">How it works</Link>
        </div>
      </div>

      <div className="container footer__bottom">
        <p>© {new Date().getFullYear()} Fundora. All rights reserved.</p>
        <div className="footer__legal">
          <Link to="/how-it-works">How it works</Link>
          <Link to="/how-it-works#trust">Trust &amp; safety</Link>
          <Link to="/register">Create account</Link>
        </div>
      </div>
    </footer>
  );
}

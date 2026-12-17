import { Search } from "lucide-react";
import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <div className="notfound-page">
      <div className="container notfound-inner">
        <span className="notfound-code">404</span>
        <h1>That page is not here.</h1>
        <p>
          The page you were looking for does not exist, or it moved. The feed is still full of projects that do.
        </p>
        <div className="button-row button-row--center">
          <Link to="/explore" className="btn btn--primary btn--lg">
            Explore campaigns
          </Link>
          <Link to="/" className="btn btn--ghost btn--lg">
            Go home
          </Link>
        </div>
        <div className="notfound-suggestions">
          <span>
            <Search size={14} /> Try one of these instead
          </span>
          <div>
            <Link to="/#categories">Categories</Link>
            <Link to="/explore?sort=popular">Most backed</Link>
            <Link to="/explore?status=funded">Recently funded</Link>
            <Link to="/how-it-works">How it works</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

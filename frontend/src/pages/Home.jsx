import { Rocket, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CategoryIcon } from "../components/CategoryIcon";
import { ProjectCover } from "../components/ProjectCover";
import { Badge } from "../components/Badge";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { CATEGORIES } from "../lib/constants";
import { daysLeftLabel, formatNumber, percent } from "../lib/format";

export function Home() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [categoryCounts, setCategoryCounts] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get("/projects?sort=popular&limit=1"),
      api.get("/projects?status=active&limit=1"),
      api.get("/projects?status=funded&limit=1"),
      api.get("/projects?status=failed&limit=1")
    ])
      .then(([featured, active, funded, failed]) => {
        if (cancelled) return;
        setData({
          featured: featured.items[0] || null,
          totals: {
            active: active.total,
            funded: funded.total,
            failed: failed.total,
            all: active.total + funded.total + failed.total
          }
        });
      })
      .catch(() => {
        // keep the hero on its loading state if the feed cannot load
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/projects/category-counts")
      .then((result) => {
        if (cancelled) return;
        const bySlug = {};
        CATEGORIES.forEach((category) => {
          bySlug[category.slug] = result.counts?.[category.name] ?? 0;
        });
        setCategoryCounts(bySlug);
      })
      .catch(() => {
        if (!cancelled) setCategoryCounts({});
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const featured = data?.featured;

  return (
    <div className="home">
      <section className="home-hero">
        <div className="container home-hero__inner">
          <div className="home-hero__copy">
            <h1>
              Back the ideas <span className="hero-accent">worth building.</span>
            </h1>
            <p className="home-hero__lead">
              Discover projects from independent creators, meet the people making them, and put your support behind the
              next thing worth caring about.
            </p>

            <div className="hero-searches">
              <span>Popular</span>
              {["Technology", "Design", "Film", "Food"].map((name) => (
                <Link key={name} to={`/explore?category=${name}`}>
                  {name}
                </Link>
              ))}
            </div>

            <div className="hero-stats">
              <div>
                <strong>{data ? formatNumber(data.totals.active) : "-"}</strong>
                <span>live campaigns</span>
              </div>
              <div>
                <strong>{data ? formatNumber(data.totals.funded) : "-"}</strong>
                <span>ideas funded</span>
              </div>
              <div>
                <strong>15</strong>
                <span>creative categories</span>
              </div>
            </div>
          </div>

          <div className="home-hero__visual">
            {featured ? (
              <article className="hero-feature">
                <div className="hero-feature__cover">
                  <ProjectCover project={featured} />
                </div>
                <div className="hero-feature__body">
                  <div className="hero-feature__topline">
                    <Badge tone="brand">{featured.category}</Badge>
                    <span>{daysLeftLabel(featured.daysLeft)}</span>
                  </div>
                  <h2>
                    <Link to={`/projects/${featured._id}`}>{featured.title}</Link>
                  </h2>
                  <p>{featured.subtitle}</p>
                  <div className="hero-feature__progress">
                    <div className="progress progress--slim">
                      <div className="progress__track">
                        <div
                          className="progress__fill"
                          style={{ width: `${Math.min(100, percent(featured.amountRaised, featured.goal))}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <span>
                        <strong>{percent(featured.amountRaised, featured.goal)}%</strong> funded
                      </span>
                    </div>
                  </div>
                  <div className="hero-feature__footer">
                    <Link to={`/projects/${featured._id}`} className="text-link">
                      View campaign
                    </Link>
                    <span>
                      <ShieldCheck size={14} /> Charged only if the goal is met
                    </span>
                  </div>
                </div>
              </article>
            ) : (
              <div className="hero-feature hero-feature--skeleton">
                <div className="skeleton skeleton-hero-cover" />
                <div className="hero-feature__body">
                  <span className="skeleton skeleton-line skeleton-line--sm" />
                  <span className="skeleton skeleton-line skeleton-line--lg" />
                  <span className="skeleton skeleton-line" />
                  <span className="skeleton skeleton-progress" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="category-rail" id="categories">
        <div className="container">
          <div className="category-rail__head">
            <h2>Explore by category</h2>
          </div>
          <div className="category-rail__grid">
            {CATEGORIES.map((category) => {
              const count = categoryCounts ? categoryCounts[category.slug] : null;
              return (
                <Link to={`/category/${category.slug}`} className="category-pill" key={category.slug}>
                  <span className="category-pill__icon">
                    <CategoryIcon category={category.name} size={22} />
                  </span>
                  <strong>{category.name}</strong>
                  <span className="category-pill__count">
                    {categoryCounts === null ? "..." : `${count ?? 0} live`}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container value-section">
        <div className="value-section__intro">
          <h2>A better home for ideas in motion.</h2>
          
        </div>
        <div className="value-list">
          <div className="value-row">
            <h3>Discover with intent</h3>
            <p>Browse by category, momentum and time left. Every campaign has a story, a maker and a clear ask.</p>
          </div>
          <div className="value-row">
            <h3>Back what resonates</h3>
            <p>Choose a reward or pledge without one. Your support only becomes a charge if the campaign succeeds.</p>
          </div>
          <div className="value-row">
            <h3>Follow the build</h3>
            <p>Creators post updates, answer questions and share the messy middle, not just the polished launch.</p>
          </div>
        </div>
      </section>

      <section className="container how-strip">
        <div className="how-strip__copy">
          <h2>From first look to first backer in three steps.</h2>
        </div>
        <div className="how-strip__steps">
          <div>
            <strong>Find a project</strong>
            <p>Explore the feed or search by category, creator or idea.</p>
          </div>
          <div>
            <strong>Choose your support</strong>
            <p>Pick a reward tier or pledge any amount.</p>
          </div>
          <div>
            <strong>Watch it happen</strong>
            <p>Follow updates and comments as the creator moves toward the goal.</p>
          </div>
        </div>
      </section>

      <section className="container creator-cta">
        <div className="creator-cta__panel">
          <div className="creator-cta__copy">
            <h2>Have something worth building? Find your first believers.</h2>
            <p>
              Launch a campaign in minutes, tell the story behind your idea, and invite the Fundora community to be part
              of it from day one.
            </p>
            <div className="button-row">
              <Link to={user?.role === "creator" ? "/studio/new" : "/start"} className="btn btn--white btn--lg">
                <Rocket size={17} /> Start a campaign
              </Link>
              <Link to="/how-it-works" className="btn btn--ghost-light btn--lg">
                See how it works
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="container home-bottom">
        <div className="home-bottom__card">
          <div>
            <h3>New here? Start with the categories.</h3>
            <p>From comics to technology, there is a corner of Fundora for every kind of idea.</p>
          </div>
          <Link to="/#categories" className="text-link">
            Browse categories
          </Link>
        </div>
        <div className="home-bottom__card">
          <div>
            <h3>Backing something? Keep it all in one place.</h3>
            <p>Create an account to track pledges, save campaigns and follow the creators you love.</p>
          </div>
          <Link to={user ? "/pledges" : "/register"} className="text-link">
            {user ? "My pledges" : "Create an account"}
          </Link>
        </div>
      </section>
    </div>
  );
}

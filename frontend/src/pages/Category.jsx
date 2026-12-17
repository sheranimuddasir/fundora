import { ArrowLeft, Compass } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CategoryIcon } from "../components/CategoryIcon";
import { EmptyState } from "../components/EmptyState";
import { Pagination } from "../components/Pagination";
import { ProjectCard } from "../components/ProjectCard";
import { FeedSkeleton } from "../components/Skeletons";
import { api, buildQuery } from "../lib/api";
import { CATEGORIES, SORT_OPTIONS, getCategory } from "../lib/constants";
import { scrollTop } from "../lib/format";
import { useFetch } from "../lib/useFetch";

export function Category() {
  const { slug } = useParams();
  const category = getCategory(slug);
  const [params, setParams] = useSearchParams();
  const sort = params.get("sort") || "ending";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const [stats, setStats] = useState({ active: null, funded: null });

  const query = buildQuery({ category: category?.name, status: "active", sort, page, limit: 12 });
  const { data, loading, error } = useFetch(category ? `/projects${query}` : null, [category?.name, query]);

  useEffect(() => {
    if (!category) return;
    let cancelled = false;
    Promise.all([
      api.get(`/projects?category=${encodeURIComponent(category.name)}&status=active&limit=1`),
      api.get(`/projects?category=${encodeURIComponent(category.name)}&status=funded&limit=1`)
    ])
      .then(([active, funded]) => {
        if (!cancelled) setStats({ active: active.total, funded: funded.total });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [category]);

  const related = useMemo(
    () => CATEGORIES.filter((item) => item.slug !== category?.slug).slice(0, 5),
    [category]
  );

  function updateSort(value) {
    const next = new URLSearchParams(params);
    next.set("sort", value);
    next.delete("page");
    setParams(next);
  }

  function goPage(nextPage) {
    const next = new URLSearchParams(params);
    if (nextPage <= 1) next.delete("page");
    else next.set("page", String(nextPage));
    setParams(next);
    scrollTop();
  }

  if (!category) {
    return (
      <div className="container page-section">
        <EmptyState
          icon={Compass}
          title="That category does not exist"
          text="Fundora has 15 categories, from Art to Theater. Pick one from the home page."
          actionTo="/#categories"
          actionLabel="Browse categories"
        />
      </div>
    );
  }

  return (
    <div className="category-page">
      <section className="category-hero">
        <div className="container category-hero__inner">
          <Link to="/#categories" className="back-link">
            <ArrowLeft size={15} /> All categories
          </Link>
          <div className="category-hero__main">
            <span className="category-hero__icon">
              <CategoryIcon category={category.name} size={34} strokeWidth={1.5} />
            </span>
            <div>
              <h1>{category.name}</h1>
              <p>{category.description}</p>
            </div>
          </div>
          <div className="category-hero__stats">
            <div>
              <strong>{stats.active === null ? "-" : stats.active}</strong>
              <span>live campaigns</span>
            </div>
            <div>
              <strong>{stats.funded === null ? "-" : stats.funded}</strong>
              <span>funded ideas</span>
            </div>
          </div>
        </div>
      </section>

      <div className="container page-section">
        <div className="category-toolbar">
          <div>
            <h2>{data ? `${data.total.toLocaleString()} live ${data.total === 1 ? "campaign" : "campaigns"}` : "Loading campaigns"}</h2>
          </div>
          <label className="toolbar-sort">
            <span>Sort</span>
            <select value={sort} onChange={(event) => updateSort(event.target.value)}>
              {SORT_OPTIONS.map((option) => (
                <option value={option.value} key={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error ? (
          <div className="inline-notice inline-notice--warning">
            <strong>Could not load this category.</strong> {error}
          </div>
        ) : loading ? (
          <FeedSkeleton count={6} />
        ) : !data?.items?.length ? (
          <EmptyState
            icon={Compass}
            title={`No live ${category.name.toLowerCase()} campaigns right now`}
            text="New ideas launch every week. Explore the full feed or check another category in the meantime."
            actionTo="/explore"
            actionLabel="Explore all campaigns"
          />
        ) : (
          <>
            <div className="project-grid">
              {data.items.map((project) => (
                <ProjectCard project={project} key={project._id} />
              ))}
            </div>
            <Pagination page={data.page} pages={data.pages} onChange={goPage} />
          </>
        )}

        <div className="related-categories">
          <div className="related-categories__head">
            <div>
              <h2>Other corners of Fundora</h2>
            </div>
            <Link to="/#categories" className="text-link">
              All categories
            </Link>
          </div>
          <div className="related-categories__grid">
            {related.map((item) => (
              <Link to={`/category/${item.slug}`} key={item.slug} className="related-category">
                <span className="related-category__icon">
                  <CategoryIcon category={item.name} size={18} />
                </span>
                <span>
                  <strong>{item.name}</strong>
                  <small>{item.tagline}</small>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

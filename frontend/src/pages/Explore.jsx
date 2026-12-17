import {
  Filter,
  Grid3X3,
  Rows3,
  SearchX,
  SlidersHorizontal,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CategoryIcon } from "../components/CategoryIcon";
import { EmptyState } from "../components/EmptyState";
import { FeedSkeleton } from "../components/Skeletons";
import { Pagination } from "../components/Pagination";
import { ProjectCard } from "../components/ProjectCard";
import { api, buildQuery } from "../lib/api";
import { CATEGORIES, COUNTRIES, SORT_OPTIONS, STATUS_OPTIONS, getCategory } from "../lib/constants";
import { useFetch } from "../lib/useFetch";
import { scrollTop } from "../lib/format";

export function Explore() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const category = params.get("category") || "";
  const status = params.get("status") || "active";
  const sort = params.get("sort") || "ending";
  const country = params.get("country") || "";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const [view, setView] = useState("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const query = buildQuery({ q, category, status, sort, country, page, limit: 12 });
  const { data, loading, error } = useFetch(`/projects${query}`, [query]);
  const categoryMeta = getCategory(category);

  useEffect(() => {
    if (filtersOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [filtersOpen]);

  const heading = useMemo(() => {
    if (q) return `Results for “${q}”`;
    if (categoryMeta) return categoryMeta.name;
    if (status === "funded") return "Funded campaigns";
    if (status === "failed") return "Campaigns that missed the goal";
    return "Explore campaigns";
  }, [q, categoryMeta, status]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    if (value === undefined || value === null || value === "" || (key === "status" && value === "active")) next.delete(key);
    else next.set(key, value);
    if (key !== "page") next.delete("page");
    setParams(next);
    setFiltersOpen(false);
  }

  function clearAll() {
    setParams(new URLSearchParams());
    setFiltersOpen(false);
  }

  function goPage(nextPage) {
    const next = new URLSearchParams(params);
    if (nextPage <= 1) next.delete("page");
    else next.set("page", String(nextPage));
    setParams(next);
    scrollTop();
  }

  const activeFilterCount = [q, category, country, status !== "active" ? status : ""].filter(Boolean).length;
  const total = data?.total ?? 0;

  const filterPanel = (
    <div className="filters">
      <div className="filters__head">
        <strong>Filters</strong>
        {activeFilterCount > 0 && (
          <button type="button" className="text-button" onClick={clearAll}>
            Clear all
          </button>
        )}
        <button type="button" className="icon-btn filters__close" onClick={() => setFiltersOpen(false)} aria-label="Close filters">
          <X size={18} />
        </button>
      </div>

      <div className="filter-group">
        <span className="filter-group__label">Category</span>
        <div className="filter-categories">
          <button
            type="button"
            className={`filter-category ${!category ? "is-active" : ""}`}
            onClick={() => update("category", "")}
          >
            <span className="filter-category__icon filter-category__icon--all">
              <SlidersHorizontal size={15} />
            </span>
            All categories
          </button>
          {CATEGORIES.map((item) => (
            <button
              type="button"
              key={item.slug}
              className={`filter-category ${category === item.name ? "is-active" : ""}`}
              onClick={() => update("category", item.name)}
            >
              <span className="filter-category__icon">
                <CategoryIcon category={item.name} size={15} />
              </span>
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <label className="filter-group__label" htmlFor="filter-status">
          Campaign status
        </label>
        <select id="filter-status" value={status} onChange={(event) => update("status", event.target.value)}>
          {STATUS_OPTIONS.map((option) => (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label className="filter-group__label" htmlFor="filter-country">
          Location
        </label>
        <select id="filter-country" value={country} onChange={(event) => update("country", event.target.value)}>
          <option value="">Anywhere</option>
          {COUNTRIES.map((name) => (
            <option value={name} key={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label className="filter-group__label" htmlFor="filter-sort">
          Sort by
        </label>
        <select id="filter-sort" value={sort} onChange={(event) => update("sort", event.target.value)}>
          {SORT_OPTIONS.map((option) => (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div className="explore-page">
      <section className="page-hero page-hero--explore">
        <div className="container">
          <h1>{heading}</h1>
          <p>
            {categoryMeta
              ? categoryMeta.description
              : "Browse independent campaigns from creators around the world. Filter by category, location and momentum, then find the idea you want to see happen."}
          </p>
        </div>
      </section>

      <div className="container explore-layout">
        <aside className="explore-sidebar">{filterPanel}</aside>

        <section className="explore-results">
          <div className="explore-toolbar">
            <div className="explore-toolbar__left">
              <button type="button" className="btn btn--ghost btn--sm filter-trigger" onClick={() => setFiltersOpen(true)}>
                <Filter size={16} /> Filters
                {activeFilterCount > 0 && <span className="filter-count">{activeFilterCount}</span>}
              </button>
              <span className="results-count">
                {loading ? "Loading campaigns…" : `${total.toLocaleString()} ${total === 1 ? "campaign" : "campaigns"} found`}
              </span>
            </div>
            <div className="explore-toolbar__right">
              <label className="toolbar-sort">
                <span>Sort</span>
                <select value={sort} onChange={(event) => update("sort", event.target.value)}>
                  {SORT_OPTIONS.map((option) => (
                    <option value={option.value} key={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="view-toggle" role="group" aria-label="View style">
                <button
                  type="button"
                  className={view === "grid" ? "is-active" : ""}
                  onClick={() => setView("grid")}
                  aria-label="Grid view"
                >
                  <Grid3X3 size={16} />
                </button>
                <button
                  type="button"
                  className={view === "list" ? "is-active" : ""}
                  onClick={() => setView("list")}
                  aria-label="List view"
                >
                  <Rows3 size={16} />
                </button>
              </div>
            </div>
          </div>

          {error ? (
            <div className="inline-notice inline-notice--warning">
              <strong>Could not load campaigns.</strong> {error}
            </div>
          ) : loading ? (
            <FeedSkeleton count={6} />
          ) : !data?.items?.length ? (
            <EmptyState
              icon={SearchX}
              title="No campaigns match those filters"
              text="Try a different category, location or search term. New ideas are added all the time."
              action={
                <button type="button" className="btn btn--primary" onClick={clearAll}>
                  Clear all filters
                </button>
              }
            />
          ) : (
            <>
              <div className={view === "grid" ? "project-grid" : "project-grid project-grid--list"}>
                {data.items.map((project) => (
                  <ProjectCard key={project._id} project={project} variant={view} />
                ))}
              </div>
              <Pagination page={data.page} pages={data.pages} onChange={goPage} />
            </>
          )}
        </section>
      </div>

      {filtersOpen && (
        <div className="filter-drawer" role="dialog" aria-modal="true" aria-label="Campaign filters">
          <div className="filter-drawer__overlay" onClick={() => setFiltersOpen(false)} />
          <div className="filter-drawer__panel">
            <div className="filter-drawer__top">
              <strong>Refine your feed</strong>
              <button type="button" className="icon-btn" onClick={() => setFiltersOpen(false)} aria-label="Close filters">
                <X size={19} />
              </button>
            </div>
            {filterPanel}
            <div className="filter-drawer__actions">
              <button type="button" className="btn btn--ghost" onClick={clearAll}>
                Clear all
              </button>
              <button type="button" className="btn btn--primary" onClick={() => setFiltersOpen(false)}>
                Show {loading ? "results" : `${total} results`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

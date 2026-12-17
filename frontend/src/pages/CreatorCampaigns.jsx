import { FolderKanban, Plus, Rocket, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DashboardShell } from "../components/DashboardShell";
import { EmptyState } from "../components/EmptyState";
import { StudioCampaignRow } from "../components/StudioCampaignRow";
import { formatNumber, percent } from "../lib/format";
import { useFetch } from "../lib/useFetch";

const TABS = [
  { key: "all", label: "All campaigns" },
  { key: "draft", label: "Drafts" },
  { key: "active", label: "Live" },
  { key: "funded", label: "Funded" },
  { key: "failed", label: "Not funded" }
];

export function CreatorCampaigns() {
  const { data, loading, error } = useFetch("/me/projects?limit=50");
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");

  const campaigns = data?.items || [];
  const summary = data?.summary || {};

  const counts = useMemo(() => {
    const base = { all: data?.total || campaigns.length };
    ["draft", "active", "funded", "failed"].forEach((key) => {
      base[key] = summary[key]?.campaigns || 0;
    });
    return base;
  }, [data?.total, campaigns.length, summary]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return campaigns.filter((project) => {
      if (tab !== "all" && project.status !== tab) return false;
      if (!term) return true;
      return (
        project.title?.toLowerCase().includes(term) ||
        project.category?.toLowerCase().includes(term) ||
        project.subtitle?.toLowerCase().includes(term)
      );
    });
  }, [campaigns, tab, search]);

  const launched = campaigns.filter((project) => project.status !== "draft");
  const avgFunded = launched.length
    ? Math.round(launched.reduce((total, project) => total + percent(project.amountRaised, project.goal), 0) / launched.length)
    : 0;

  return (
    <DashboardShell
      title="Your campaigns"
      subtitle="Every idea you have started, from the first draft to the final backer."
      actions={
        <Link to="/studio/new" className="btn btn--primary">
          <Plus size={16} /> New campaign
        </Link>
      }
    >
      <div className="studio-summary-strip">
        <div>
          <span>Average funded</span>
          <strong>{avgFunded}%</strong>
        </div>
        <div>
          <span>All campaigns</span>
          <strong>{formatNumber(data?.total || 0)}</strong>
        </div>
        <div>
          <span>Live right now</span>
          <strong>{formatNumber(counts.active)}</strong>
        </div>
        <div>
          <span>Still in draft</span>
          <strong>{formatNumber(counts.draft)}</strong>
        </div>
      </div>

      <div className="studio-filterbar">
        <div className="studio-tabs" role="tablist" aria-label="Filter campaigns by status">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={tab === item.key ? "is-active" : ""}
              onClick={() => setTab(item.key)}
            >
              {item.label}
              <span>{counts[item.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <label className="studio-search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your campaigns"
            aria-label="Search your campaigns"
          />
        </label>
      </div>

      <section className="panel">
        <div className="panel__head">
          <div>
            <p className="eyebrow">{tab === "all" ? "Everything you have made" : TABS.find((item) => item.key === tab)?.label}</p>
            <h2>
              {loading ? "Loading campaigns" : `${filtered.length} ${filtered.length === 1 ? "campaign" : "campaigns"}`}
            </h2>
          </div>
          <span className="panel__hint">
            Drafts stay private until you launch
          </span>
        </div>

        {error ? (
          <div className="inline-notice inline-notice--warning">
            <strong>Could not load your campaigns.</strong> {error.message}
          </div>
        ) : loading ? (
          <div className="studio-list">
            {[1, 2, 3, 4].map((item) => (
              <div className="studio-campaign studio-campaign--skeleton" key={item}>
                <span className="skeleton skeleton-thumb" />
                <div>
                  <span className="skeleton skeleton-line skeleton-line--lg" />
                  <span className="skeleton skeleton-line skeleton-line--sm" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={tab === "draft" ? Rocket : FolderKanban}
            title={
              search
                ? "No campaigns match that search"
                : tab === "all"
                  ? "You have not started a campaign yet"
                  : `No ${TABS.find((item) => item.key === tab)?.label.toLowerCase()} campaigns`
            }
            text={
              search
                ? "Try a different word, or clear the search to see all your campaigns."
                : "A campaign starts with a title, a goal and a story worth telling. You can save it as a draft and refine it over time."
            }
            action={
              search ? (
                <button type="button" className="btn btn--ghost" onClick={() => setSearch("")}>
                  Clear search
                </button>
              ) : (
                <Link to="/studio/new" className="btn btn--primary">
                  <Plus size={16} /> Start a campaign
                </Link>
              )
            }
          />
        ) : (
          <div className="studio-list">
            {filtered.map((project) => (
              <StudioCampaignRow project={project} key={project._id} />
            ))}
          </div>
        )}
      </section>

      <div className="studio-banner studio-banner--soft">
        <div>
          <span className="eyebrow">A small reminder</span>
          <h3>Most campaigns are won before launch day.</h3>
          <p>Ask five people to read your story. If they cannot explain the idea back to you, rewrite the first paragraph.</p>
        </div>
        <Link to="/how-it-works" className="btn btn--ghost">
          Creator guide
        </Link>
      </div>
    </DashboardShell>
  );
}

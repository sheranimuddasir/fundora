import { CalendarDays, CheckCircle2, Compass, HandCoins, SearchX, ShieldCheck, Target } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { Pagination } from "../components/Pagination";
import { StatusBadge } from "../components/Badge";
import { formatDate, formatMoney, formatNumber, hasReachedGoal, percent } from "../lib/format";
import { useFetch } from "../lib/useFetch";

export function MyPledges() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const { data, loading, error } = useFetch(`/me/pledges?page=${page}&limit=12`, [page]);

  const summary = data?.summary || {};
  const items = data?.items || [];

  const totals = useMemo(() => {
    const pledged = summary.pledged?.amount || 0;
    const collected = summary.collected?.amount || 0;
    const cancelled = summary.cancelled?.amount || 0;
    const count = data?.total || 0;
    const campaigns = items.length;
    return { pledged, collected, cancelled, count, campaigns };
  }, [summary, data?.total, items.length]);

  const filtered = useMemo(
    () => (statusFilter === "all" ? items : items.filter((pledge) => pledge.status === statusFilter)),
    [items, statusFilter]
  );

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="pledges-page">
      <section className="page-hero page-hero--pledges">
        <div className="container">
          <div className="pledges-hero">
            <div>
              <h1>The ideas you decided to back.</h1>
              <p>
                Every pledge is a small bet on something you want to exist. Track what is live, what funded and what is
                still finding its people.
              </p>
            </div>
            <div className="pledges-hero__stats">
              <div>
                <span>Total pledged</span>
                <strong>{formatMoney(totals.pledged + totals.collected, "USD")}</strong>
              </div>
              <div>
                <span>Campaigns backed</span>
                <strong>{formatNumber(totals.count)}</strong>
              </div>
              <div>
                <span>Collected</span>
                <strong>{formatMoney(totals.collected, "USD")}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container page-section pledges-layout">
        <div className="pledges-toolbar">
          <div>
            <h2>{loading ? "Loading your pledges" : `${formatNumber(data?.total || 0)} pledges`}</h2>
          </div>
          <div className="segmented-tabs segmented-tabs--compact" role="tablist" aria-label="Filter pledges">
            {[
              { key: "all", label: "All" },
              { key: "pledged", label: "Pledged" },
              { key: "collected", label: "Collected" },
              { key: "cancelled", label: "Cancelled" }
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={statusFilter === item.key}
                className={statusFilter === item.key ? "is-active" : ""}
                onClick={() => setStatusFilter(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="inline-notice inline-notice--warning">
            <ShieldCheck size={18} />
            <div>
              <strong>Your pledges could not load.</strong>
              <span>{error.message}</span>
            </div>
          </div>
        ) : loading ? (
          <div className="pledge-list">
            {[1, 2, 3].map((item) => (
              <div className="pledge-row pledge-row--skeleton" key={item}>
                <span className="skeleton skeleton-thumb" />
                <div>
                  <span className="skeleton skeleton-line skeleton-line--lg" />
                  <span className="skeleton skeleton-line skeleton-line--sm" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="You have not backed a campaign yet"
            text="Find an idea that makes you think “I want to see this exist.” Explore the whole flow and back what moves you."
            actionTo="/explore"
            actionLabel="Explore campaigns"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={`No ${statusFilter} pledges`}
            text="Try another status filter to see the rest of your backing history."
            action={
              <button type="button" className="btn btn--ghost" onClick={() => setStatusFilter("all")}>
                Show all pledges
              </button>
            }
          />
        ) : (
          <div className="pledge-list">
            {filtered.map((pledge) => {
              const campaign = pledge.campaign || {};
              const progress = percent(campaign.amountRaised, campaign.goal);
              const reachedGoal = hasReachedGoal(campaign);
              return (
                <article className="pledge-row" key={pledge._id}>
                  <div className="pledge-row__icon">
                    {pledge.status === "collected" ? <CheckCircle2 size={20} /> : <HandCoins size={20} />}
                  </div>
                  <div className="pledge-row__main">
                    <div className="pledge-row__top">
                      <div>
                        <StatusBadge status={pledge.status} />
                        {campaign.status && (
                          <span className={`status-dot status-dot--${campaign.status}`}>
                            {reachedGoal && (campaign.status === "active" || campaign.status === "funded")
                              ? "goal reached"
                              : campaign.status}
                          </span>
                        )}
                      </div>
                      <span className="pledge-row__date">
                        <CalendarDays size={14} /> {formatDate(pledge.createdAt)}
                      </span>
                    </div>
                    <h3>
                      <Link to={`/projects/${pledge.projectId}`}>{campaign.title || "Campaign"}</Link>
                    </h3>
                    <div className="pledge-row__meta">
                      <span>
                        <strong>{formatMoney(pledge.amount, "USD")}</strong> pledged
                      </span>
                      <span>{pledge.tierId ? `Reward tier #${pledge.tierId}` : "No reward selected"}</span>
                      <span>
                        <Target size={13} /> {reachedGoal ? "Goal reached" : `${progress}% funded`}
                      </span>
                    </div>
                    <div className="progress progress--slim">
                      <div className="progress__track">
                        <div className="progress__fill" style={{ width: `${Math.min(100, progress)}%` }} />
                      </div>
                    </div>
                  </div>
                  <div className="pledge-row__side">
                    <span className="pledge-row__amount">{formatMoney(pledge.amount, "USD")}</span>
                    <Link to={`/projects/${pledge.projectId}`} className="btn btn--ghost btn--sm">
                      View
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <Pagination page={page} pages={pages} onChange={setPage} />
      </section>
    </div>
  );
}

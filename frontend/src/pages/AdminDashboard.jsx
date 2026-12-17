import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Database,
  Globe2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
  XCircle
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Badge } from "../components/Badge";
import { DashboardShell } from "../components/DashboardShell";
import { EmptyState } from "../components/EmptyState";
import { StatCard } from "../components/StatCard";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { formatMoney, formatMonth, formatNumber } from "../lib/format";
import { useFetch } from "../lib/useFetch";

const REPORT_GROUPS = {
  "funding-progress": "Campaigns",
  "category-totals": "Money",
  "success-rate": "Campaigns",
  "top-backers": "People",
  "pledges-per-month": "Money",
  "tier-popularity": "Rewards",
  "top-creators": "People",
  "pledge-sizes": "Money",
  integrity: "Integrity",
  "users-by-role": "People",
  "campaigns-by-country": "Campaigns"
};

const GROUP_ORDER = ["Campaigns", "Money", "People", "Rewards", "Integrity"];

// Campaign goal and raised money amounts stay out of report tables; progress is shown as a percentage.
const HIDDEN_REPORT_COLUMNS = new Set(["goal", "amountRaised", "totalRaised"]);

const COLUMN_LABELS = {
  _id: "Ref",
  title: "Campaign",
  category: "Category",
  goal: "Goal",
  amountRaised: "Raised",
  backersCount: "Backers",
  percentFunded: "Funded",
  daysLeft: "Days left",
  totalPledged: "Total pledged",
  pledges: "Pledges",
  avgPledge: "Average pledge",
  finished: "Finished",
  funded: "Funded",
  successRate: "Success rate",
  name: "Name",
  campaignsBacked: "Campaigns backed",
  amount: "Amount",
  campaignsOffering: "Campaigns offering",
  totalClaimed: "Total claimed",
  avgMinPledge: "Average minimum",
  campaigns: "Campaigns",
  totalRaised: "Total raised",
  totalAmount: "Total amount",
  pledgeSum: "Pledge sum",
  pledgeCount: "Pledge count",
  users: "Users",
  campaignsCreated: "Campaigns created",
  campaignsBackedCount: "Campaigns backed",
  distinctCreators: "Distinct creators",
  creators: "Creators"
};

function cellValue(key, value, reportKey) {
  if (value === null || value === undefined) return "-";
  if (key === "_id" && reportKey === "pledges-per-month" && typeof value === "string") {
    return formatMonth(value);
  }
  if (key === "_id" && typeof value === "string" && /^[a-f0-9]{24}$/i.test(value)) {
    return `#${value.slice(-6)}`;
  }
  if (HIDDEN_REPORT_COLUMNS.has(key)) return "";
  if (Array.isArray(value)) return value.join(", ") || "-";
  if (typeof value === "object") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (/percent|rate/i.test(key)) return `${value.toLocaleString("en-US")}%`;
    if (/amount|raised|pledged|goal|avgPledge|totalPledged|totalRaised|totalAmount|pledgeSum/i.test(key)) {
      return formatMoney(value, "USD", { compact: value >= 10000 });
    }
    return formatNumber(value);
  }
  if (typeof value === "string" && /^[a-z]+$/i.test(value) && ["active", "funded", "failed", "draft", "pledged", "collected", "cancelled"].includes(value)) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
  return String(value);
}

function columnsFor(rows) {
  const columns = [];
  rows.forEach((row) => {
    Object.keys(row).forEach((key) => {
      if (!HIDDEN_REPORT_COLUMNS.has(key) && !columns.includes(key)) columns.push(key);
    });
  });
  return columns;
}

export function AdminDashboard() {
  const [params, setParams] = useSearchParams();
  const showReports = params.get("view") === "reports";
  const toast = useToast();

  if (showReports) {
    return (
      <DashboardShell
        variant="admin"
        title="Reports"
        subtitle="The full set of reports behind the platform numbers."
        actions={
          <Link to="/admin" className="btn btn--ghost">
            <ArrowLeft size={16} /> Back to overview
          </Link>
        }
      >
        <ReportsView />
      </DashboardShell>
    );
  }

  return <AdminOverview setParams={setParams} toast={toast} />;
}

function AdminOverview({ setParams, toast }) {
  const users = useFetch("/reports/users-by-role");
  const categories = useFetch("/reports/category-totals");
  const funding = useFetch("/reports/funding-progress");
  const topCreators = useFetch("/reports/top-creators");
  const topBackers = useFetch("/reports/top-backers");
  const success = useFetch("/reports/success-rate");
  const months = useFetch("/reports/pledges-per-month");
  const integrity = useFetch("/reports/integrity");
  const activeProjects = useFetch("/projects?status=active&limit=1");
  const fundedProjects = useFetch("/projects?status=funded&limit=1");
  const failedProjects = useFetch("/projects?status=failed&limit=1");

  const [finalizing, setFinalizing] = useState(false);
  const [finalizeResult, setFinalizeResult] = useState(null);

  const roleRows = users.data?.rows || [];
  const categoryRows = categories.data?.rows || [];
  const successRows = success.data?.rows || [];
  const monthRows = months.data?.rows || [];

  const totals = useMemo(() => {
    const totalUsers = roleRows.reduce((sum, row) => sum + (row.users || 0), 0);
    const creators = roleRows.find((row) => row._id === "creator")?.users || 0;
    const explorers = roleRows.find((row) => row._id === "explorer")?.users || 0;
    const totalPledged = categoryRows.reduce((sum, row) => sum + (row.totalPledged || 0), 0);
    const totalPledges = categoryRows.reduce((sum, row) => sum + (row.pledges || 0), 0);
    const finished = successRows.reduce((sum, row) => sum + (row.finished || 0), 0);
    const funded = successRows.reduce((sum, row) => sum + (row.funded || 0), 0);
    return {
      totalUsers,
      creators,
      explorers,
      totalPledged,
      totalPledges,
      finished,
      funded,
      successRate: finished ? Math.round((funded / finished) * 1000) / 10 : 0,
      active: activeProjects.data?.total ?? 0,
      fundedCampaigns: fundedProjects.data?.total ?? 0,
      failedCampaigns: failedProjects.data?.total ?? 0
    };
  }, [roleRows, categoryRows, successRows, activeProjects.data, fundedProjects.data, failedProjects.data]);

  const maxCategory = Math.max(1, ...categoryRows.map((row) => row.totalPledged || 0));
  const maxMonth = Math.max(1, ...monthRows.map((row) => row.amount || 0));
  const integrityRows = integrity.data?.rows || [];
  const integrityOk = integrity.data && integrityRows.length === 0;

  async function finalize() {
    setFinalizing(true);
    try {
      const result = await api.post("/admin/finalize");
      setFinalizeResult(result);
      toast.success(
        result.finalized === 0
          ? "No campaigns have passed their deadline since the last run."
          : `${result.finalized} campaign${result.finalized === 1 ? "" : "s"} finalized and their pledges updated.`,
        "Finalization complete"
      );
      [funding.reload, activeProjects.reload, fundedProjects.reload, failedProjects.reload, categories.reload, success.reload].forEach((reload) => reload());
    } catch (requestError) {
      toast.error(requestError?.message || "Finalization failed.", "Could not finalize");
    } finally {
      setFinalizing(false);
    }
  }

  return (
    <DashboardShell
      variant="admin"
      title="Platform overview"
      subtitle="A live read of the marketplace: who is here, what is moving, and whether the numbers add up."
      actions={
        <button type="button" className="btn btn--ghost" onClick={() => setParams({ view: "reports" })}>
          <BarChart3 size={16} /> All reports
        </button>
      }
    >
      <div className="stat-grid">
        <StatCard
          icon={Users}
          label="People on Fundora"
          value={users.loading ? "-" : formatNumber(totals.totalUsers)}
          hint={`${formatNumber(totals.creators)} creators, ${formatNumber(totals.explorers)} explorers`}
          tone="brand"
        />
        <StatCard
          icon={Wallet}
          label="Money pledged"
          value={categories.loading ? "-" : formatMoney(totals.totalPledged, "USD", { compact: true })}
          hint={`${formatNumber(totals.totalPledges)} pledges recorded`}
          tone="green"
        />
        <StatCard
          icon={Activity}
          label="Live campaigns"
          value={activeProjects.loading ? "-" : formatNumber(totals.active)}
          hint={`${formatNumber(totals.fundedCampaigns)} funded, ${formatNumber(totals.failedCampaigns)} not funded`}
          tone="violet"
        />
        <StatCard
          icon={TrendingUp}
          label="Success rate"
          value={success.loading ? "-" : `${totals.successRate}%`}
          hint={`${formatNumber(totals.funded)} of ${formatNumber(totals.finished)} finished campaigns`}
          tone="amber"
        />
      </div>

      <div className="admin-grid">
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>Pledged by category</h2>
            </div>
            {categories.data && <span className="panel__hint">{categoryRows.length} categories</span>}
          </div>

          {categories.loading ? (
            <div className="bar-skeleton">
              {[1, 2, 3, 4].map((item) => (
                <span className="skeleton skeleton-line" key={item} />
              ))}
            </div>
          ) : (
            <div className="category-bars">
              {categoryRows.map((row) => (
                <div className="category-bar" key={row._id}>
                  <div className="category-bar__head">
                    <strong>{row._id}</strong>
                    <span>{formatMoney(row.totalPledged, "USD", { compact: true })}</span>
                  </div>
                  <div className="category-bar__track">
                    <span style={{ width: `${Math.max(3, ((row.totalPledged || 0) / maxCategory) * 100)}%` }} />
                  </div>
                  <div className="category-bar__meta">
                    <span>{formatNumber(row.pledges)} pledges</span>
                    <span>{formatMoney(row.avgPledge, "USD")} average</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="admin-side">
          <section className="panel panel--tint">
            <div className="panel__head panel__head--stack">
              <div>
                <h2>Finalize expired projects</h2>
              </div>
            </div>
            <p className="panel-copy">
              This closes every campaign whose deadline has passed. Funded campaigns become
              <strong> funded</strong>, missed campaigns become <strong>failed</strong>, and pledges update to collected
              or cancelled in one transaction per campaign.
            </p>
            <button type="button" className="btn btn--primary btn--block" onClick={finalize} disabled={finalizing}>
              {finalizing ? <Loader2 size={16} className="spin" /> : <CalendarClock size={16} />}
              {finalizing ? "Running finalizer…" : "Finalize campaigns now"}
            </button>
            {finalizeResult && (
              <div className="finalize-result">
                <span className={finalizeResult.finalized > 0 ? "finalize-result__icon is-done" : "finalize-result__icon"}>
                  {finalizeResult.finalized > 0 ? <CheckCircle2 size={17} /> : <CalendarClock size={17} />}
                </span>
                <div>
                  <strong>{finalizeResult.finalized} campaigns finalized</strong>
                  {finalizeResult.results?.length > 0 ? (
                    <ul>
                      {finalizeResult.results.slice(0, 4).map((item) => (
                        <li key={String(item.id)}>
                          {item.title} <span>→ {item.outcome}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span>Nothing was due just now.</span>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className={`panel integrity-panel ${integrityOk ? "is-ok" : "is-warning"}`}>
            <div className="panel__head panel__head--stack">
              <div>
                <h2>Integrity audit</h2>
              </div>
            </div>
            <div className="integrity-panel__status">
              {integrity.loading ? (
                <Loader2 size={22} className="spin" />
              ) : integrityOk ? (
                <CheckCircle2 size={24} />
              ) : (
                <AlertTriangle size={24} />
              )}
              <div>
                <strong>{integrity.loading ? "Checking totals…" : integrityOk ? "Every total is consistent" : "Mismatched campaign totals found"}</strong>
                <span>
                  {integrityOk
                    ? "Campaign amountRaised and backersCount match the pledge records."
                    : `${integrityRows.length} campaign${integrityRows.length === 1 ? "" : "s"} need a closer look in the integrity report.`}
                </span>
              </div>
            </div>
            {!integrityOk && integrity.data && (
              <button type="button" className="btn btn--ghost btn--block" onClick={() => setParams({ view: "reports" })}>
                Open integrity report
              </button>
            )}
          </section>
        </div>
      </div>

      <div className="admin-grid admin-grid--even">
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>Active campaigns closest to goal</h2>
            </div>
            <button type="button" className="text-link" onClick={() => setParams({ view: "reports" })}>
              Full report
            </button>
          </div>
          {funding.loading ? (
            <div className="bar-skeleton">
              {[1, 2, 3, 4].map((item) => (
                <span className="skeleton skeleton-line" key={item} />
              ))}
            </div>
          ) : (funding.data?.rows || []).length === 0 ? (
            <EmptyState icon={Activity} title="No live campaigns" text="Launched campaigns show up here." compact />
          ) : (
            <ol className="top-campaign-list">
              {(funding.data?.rows || []).slice(0, 6).map((row, index) => (
                <li key={`${row.title}-${index}`}>
                  <span className="top-campaign-list__rank">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <strong>{row.title}</strong>
                    <span>{row.category}</span>
                  </div>
                  <div className="top-campaign-list__bar">
                    <span style={{ width: `${Math.min(100, row.percentFunded || 0)}%` }} />
                  </div>
                  <strong className="top-campaign-list__pct">{row.percentFunded}%</strong>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>By month</h2>
            </div>
            <span className="panel__hint">All time</span>
          </div>
          {months.loading ? (
            <div className="bar-skeleton">
              {[1, 2, 3, 4].map((item) => (
                <span className="skeleton skeleton-line" key={item} />
              ))}
            </div>
          ) : (
            <div className="month-chart">
              {monthRows.map((row) => (
                <div className="month-chart__col" key={row._id} title={`${formatMonth(row._id)}: ${formatNumber(row.pledges)} pledges`}>
                  <span className="month-chart__value">{formatMoney(row.amount, "USD", { compact: true })}</span>
                  <div className="month-chart__bar-wrap">
                    <div className="month-chart__bar" style={{ height: `${Math.max(6, ((row.amount || 0) / maxMonth) * 100)}%` }} />
                  </div>
                  <span className="month-chart__label">{formatMonth(row._id).split(" ")[0]}</span>
                  <span className="month-chart__meta">{formatNumber(row.pledges)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="admin-grid admin-grid--even">
        <PeopleTable
          title="Top creators"
          icon={TrendingUp}
          rows={topCreators.data?.rows || []}
          loading={topCreators.loading}
          firstKey="name"
          columns={[
            { key: "campaigns", label: "Campaigns" },
            { key: "funded", label: "Funded" }
          ]}
        />
        <PeopleTable
          title="Top backers"
          icon={Users}
          rows={topBackers.data?.rows || []}
          loading={topBackers.loading}
          firstKey="name"
          columns={[
            { key: "campaignsBacked", label: "Campaigns" },
            { key: "totalPledged", label: "Pledged", money: true }
          ]}
        />
      </div>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>Reports library</h2>
            <p className="section-subtitle">Eleven reports covering money, people, campaigns and data integrity.</p>
          </div>
          <button type="button" className="btn btn--primary" onClick={() => setParams({ view: "reports" })}>
            Open reports <BarChart3 size={16} />
          </button>
        </div>
        <div className="report-preview-grid">
          {Object.entries(REPORT_GROUPS).map(([key, group]) => (
            <button type="button" key={key} className="report-preview" onClick={() => setParams({ view: "reports", report: key })}>
              <span>{group}</span>
              <strong>{key.replaceAll("-", " ")}</strong>
            </button>
          ))}
        </div>
      </section>
    </DashboardShell>
  );
}

function PeopleTable({ title, icon: Icon, rows, loading, firstKey, columns }) {
  return (
    <section className="panel">
      <div className="panel__head">
        <div>
          <h2>{title}</h2>
        </div>
        <span className="panel__hint">
          <Icon size={14} /> Top 10
        </span>
      </div>
      {loading ? (
        <div className="bar-skeleton">
          {[1, 2, 3].map((item) => (
            <span className="skeleton skeleton-line" key={item} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="muted-text">No data yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table data-table--compact">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                {columns.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row[firstKey]}-${index}`}>
                  <td>{index + 1}</td>
                  <td>
                    <strong>{row[firstKey] || "-"}</strong>
                  </td>
                  {columns.map((column) => (
                    <td key={column.key}>
                      {column.money ? formatMoney(row[column.key], "USD", { compact: true }) : formatNumber(row[column.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ReportsView() {
  const [params, setParams] = useSearchParams();
  const selected = params.get("report") || "funding-progress";
  const { data: list, loading: listLoading, error: listError } = useFetch("/reports");
  const report = useFetch(`/reports/${selected}`, [selected]);

  const groups = useMemo(() => {
    const map = new Map(GROUP_ORDER.map((group) => [group, []]));
    (list || []).forEach((item) => {
      const group = REPORT_GROUPS[item.key] || "Campaigns";
      if (!map.has(group)) map.set(group, []);
      map.get(group).push(item);
    });
    return [...map.entries()].filter(([, items]) => items.length);
  }, [list]);

  const columns = columnsFor(report.data?.rows || []);

  function select(key) {
    setParams({ view: "reports", report: key });
  }

  return (
    <div className="reports-layout">
      <aside className="panel reports-sidebar">
        <div className="panel__head panel__head--stack">
          <div>
            <h2>All reports</h2>
          </div>
        </div>
        {listLoading ? (
          <div className="reports-sidebar__skeleton">
            {[1, 2, 3, 4, 5].map((item) => (
              <span className="skeleton skeleton-line" key={item} />
            ))}
          </div>
        ) : listError ? (
          <p className="form-error">{listError.message}</p>
        ) : (
          groups.map(([group, items]) => (
            <div className="reports-group" key={group}>
              <span className="reports-group__label">{group}</span>
              {items.map((item) => (
                <button
                  type="button"
                  key={item.key}
                  className={selected === item.key ? "is-active" : ""}
                  onClick={() => select(item.key)}
                >
                  <span>{item.title}</span>
                </button>
              ))}
            </div>
          ))
        )}
      </aside>

      <section className="panel reports-main">
        <div className="panel__head">
          <div>
            <p className="eyebrow">Report output</p>
            <h2>{report.data?.title || "Report"}</h2>
            <p className="section-subtitle">
              Report id: <code>{report.data?.key || selected}</code>
            </p>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={report.reload} disabled={report.loading}>
            <RefreshCw size={15} className={report.loading ? "spin" : ""} /> Refresh
          </button>
        </div>

        {report.error ? (
          <div className="inline-notice inline-notice--warning">
            <AlertTriangle size={18} />
            <div>
              <strong>This report could not run.</strong>
              <span>{report.error.message}</span>
            </div>
          </div>
        ) : report.loading ? (
          <div className="report-skeleton">
            {[1, 2, 3, 4, 5].map((item) => (
              <span className="skeleton skeleton-line" key={item} />
            ))}
          </div>
        ) : !report.data?.rows?.length ? (
          <EmptyState
            icon={selected === "integrity" ? CheckCircle2 : Database}
            title={selected === "integrity" ? "Everything checks out" : "This report returned no rows"}
            text={
              selected === "integrity"
                ? "Campaign totals and pledge records are consistent. An empty integrity report is the healthy result."
                : "There is no data for this report yet. That can be normal on a new platform."
            }
            compact
          />
        ) : (
          <>
            <div className="report-meta">
              <span>
                <Database size={14} /> {report.data.rows.length} row{report.data.rows.length === 1 ? "" : "s"}
              </span>
              <span>
                <ShieldCheck size={14} /> Admin access only
              </span>
            </div>
            <div className="table-wrap report-table-wrap">
              <table className="data-table report-table">
                <thead>
                  <tr>
                    {columns.map((key) => (
                      <th key={key}>{COLUMN_LABELS[key] || key.replaceAll("-", " ")}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.data.rows.map((row, index) => (
                    <tr key={index}>
                      {columns.map((key) => (
                        <td key={key}>{cellValue(key, row[key], report.data.key)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="reports-footnote">
          <Globe2 size={15} />
          <span>
            These figures update live from the platform database. The finalizer updates funding status; reports are
            read-only.
          </span>
        </div>
      </section>
    </div>
  );
}

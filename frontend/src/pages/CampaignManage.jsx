import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  Eye,
  HandCoins,
  Layers3,
  Megaphone,
  PencilLine,
  Rocket,
  ShieldCheck,
  Target,
  Trash2,
  Users
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Badge, StatusBadge } from "../components/Badge";
import { DashboardShell } from "../components/DashboardShell";
import { EmptyState } from "../components/EmptyState";
import { Modal } from "../components/Modal";
import { ShareButton } from "../components/ShareButton";
import { PageLoader } from "../components/Skeletons";
import { StatCard } from "../components/StatCard";
import { UpdatesSection } from "../components/UpdatesSection";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { daysLeftLabel, formatDate, formatMoney, formatNumber, hasReachedGoal, percent } from "../lib/format";
import { useFetch } from "../lib/useFetch";

export function CampaignManage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { data: project, loading, error, reload } = useFetch(`/projects/${id}`, [id]);
  const [backerPage, setBackerPage] = useState(1);
  const { data: backerData, loading: backersLoading } = useFetch(
    project ? `/projects/${id}/pledges?page=${backerPage}&limit=10` : null,
    [id, backerPage]
  );
  const [duration, setDuration] = useState("30");
  const [launching, setLaunching] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const currency = project?.currency || "USD";
  const funded = percent(project?.amountRaised, project?.goal);
  const reachedGoal = hasReachedGoal(project);
  const tierById = useMemo(() => {
    const map = new Map();
    (project?.rewardTiers || []).forEach((tier) => map.set(tier.tierId, tier));
    return map;
  }, [project?.rewardTiers]);

  const readiness = {
    cover: Boolean(project?.media?.coverImageUrl),
    story: (project?.story || []).length > 0,
    rewards: (project?.rewardTiers || []).length > 0
  };
  const ready = readiness.cover && readiness.story && readiness.rewards;
  const backerPages = backerData ? Math.max(1, Math.ceil(backerData.total / backerData.limit)) : 1;

  async function launch() {
    const days = Number(duration);
    if (!Number.isInteger(days) || days < 1 || days > 60) {
      setActionError("Choose a campaign length from 1 to 60 days.");
      return;
    }
    setLaunching(true);
    setActionError("");
    try {
      await api.post(`/projects/${id}/launch`, { durationDays: days });
      toast.success(`The campaign is live for ${days} days. Time to tell your people.`, "Launched");
      reload();
    } catch (requestError) {
      setActionError(
        `${requestError?.message || "The campaign could not be launched."} ${
          requestError?.details?.length ? requestError.details.join(" ") : ""
        }`.trim()
      );
    } finally {
      setLaunching(false);
    }
  }

  async function removeCampaign() {
    setDeleting(true);
    setActionError("");
    try {
      await api.delete(`/projects/${id}`);
      toast.success("The draft was deleted. Launched campaigns stay on record.", "Draft removed");
      navigate("/studio/campaigns", { replace: true });
    } catch (requestError) {
      setActionError(requestError?.message || "The campaign could not be deleted.");
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <PageLoader label="Opening your campaign…" />;
  }

  if (error || !project) {
    return (
      <div className="container page-section">
        <EmptyState
          icon={ShieldCheck}
          title="This campaign could not be opened"
          text={error?.message || "It may have been removed, or it may not belong to your account."}
          actionTo="/studio/campaigns"
          actionLabel="Back to your campaigns"
        />
      </div>
    );
  }

  const isOwner = user && String(user.id) === String(project.creatorId);
  if (!isOwner && user?.role !== "admin") {
    return (
      <div className="container page-section">
        <EmptyState
          icon={ShieldCheck}
          title="This is not your campaign"
          text="Only the creator who launched this campaign can manage it. You can still view, save or back it from the public page."
          actionTo={`/projects/${project._id}`}
          actionLabel="View the campaign"
        />
      </div>
    );
  }

  return (
    <DashboardShell
      title={project.title}
      subtitle={
        project.status === "draft"
          ? "Your draft is private. Finish the checks below, then launch when it feels ready."
          : "Track the campaign, answer backers and keep the story moving."
      }
      actions={
        <>
          <Link to={`/projects/${project._id}`} className="btn btn--ghost">
            <Eye size={16} /> View campaign
          </Link>
          {project.status === "draft" && (
            <Link to={`/studio/${project._id}/edit`} className="btn btn--primary">
              <PencilLine size={16} /> Edit campaign
            </Link>
          )}
        </>
      }
    >
      <div className="manage-topbar">
        <Link to="/studio/campaigns" className="back-link">
          <ArrowLeft size={15} /> All campaigns
        </Link>
        <div className="manage-topbar__meta">
          <StatusBadge status={project.status} goalReached={reachedGoal} />
          <Badge tone="muted">{project.category}</Badge>
          <span className="meta-inline">
            <CalendarDays size={14} /> {project.status === "draft" ? "Not launched yet" : `Ends ${formatDate(project.deadline)}`}
          </span>
        </div>
      </div>

      {actionError && (
        <div className="inline-notice inline-notice--warning">
          <ShieldCheck size={18} />
          <div>
            <strong>That action did not go through.</strong>
            <span>{actionError}</span>
          </div>
        </div>
      )}

      <div className="stat-grid">
        <StatCard
          icon={Layers3}
          label="Reward tiers"
          value={formatNumber((project.rewardTiers || []).length)}
          hint="available to backers"
          tone="brand"
        />
        <StatCard
          icon={Users}
          label="Backers"
          value={formatNumber(project.backersCount)}
          hint={project.status === "draft" ? "opens after launch" : "people backing the idea"}
          tone="violet"
        />
        <StatCard
          icon={Target}
          label="Funded"
          value={`${funded}%`}
          hint={funded >= 100 ? "goal reached" : "of the funding goal"}
          tone="green"
        />
        <StatCard
          icon={Clock3}
          label={project.status === "draft" ? "Window" : project.status === "active" ? "Days left" : "Status"}
          value={
            project.status === "draft"
              ? "Not live"
              : project.status === "active"
                ? formatNumber(project.daysLeft)
                : project.status === "funded"
                  ? "Funded"
                  : "Ended"
          }
          hint={project.status === "active" ? daysLeftLabel(project.daysLeft) : project.status === "draft" ? "choose 1–60 days" : "finalized"}
          tone="amber"
        />
      </div>

      <div className="manage-grid">
        <div className="manage-main">
          {project.status === "draft" ? (
            <section className="panel">
              <div className="panel__head">
                <div>
                  <h2>Launch checklist</h2>
                </div>
                <Badge tone={ready ? "success" : "warning"} dot>
                  {ready ? "Ready to launch" : "Still missing a few things"}
                </Badge>
              </div>

              <ul className="launch-checklist">
                <ChecklistItem done={readiness.cover} text="At least one cover image" to={`/studio/${project._id}/edit?step=3`} />
                <ChecklistItem done={readiness.story} text="At least one complete story section" to={`/studio/${project._id}/edit?step=1`} />
                <ChecklistItem done={readiness.rewards} text="At least one complete reward tier" to={`/studio/${project._id}/edit?step=2`} />
                <ChecklistItem done={Boolean(project.subtitle)} text="A short subtitle (recommended)" to={`/studio/${project._id}/edit?step=0`} optional />
                <ChecklistItem done={(project.budget || []).length > 0} text="A budget breakdown (recommended)" to={`/studio/${project._id}/edit?step=1`} optional />
              </ul>

              <div className="launch-panel">
                <div>
                  <h3>Choose your funding window</h3>
                  <p>Campaigns run for 1 to 60 days. Backers are only charged if you reach the goal.</p>
                </div>
                <label className="field launch-panel__field">
                  <span className="field-label">Length</span>
                  <div className="days-input">
                    <input
                      type="number"
                      min="1"
                      max="60"
                      step="1"
                      value={duration}
                      onChange={(event) => setDuration(event.target.value)}
                      inputMode="numeric"
                    />
                    <span>days</span>
                  </div>
                </label>
                <button type="button" className="btn btn--primary btn--lg" onClick={launch} disabled={!ready || launching}>
                  {launching ? "Launching…" : "Launch campaign"} <Rocket size={17} />
                </button>
              </div>
              {!ready && <p className="launch-hint">Complete the required checks above to enable launch.</p>}
            </section>
          ) : (
            <section className="panel">
              <div className="panel__head">
                <div>
                  <h2>Funding progress</h2>
                </div>
                <StatusBadge status={project.status} goalReached={reachedGoal} />
              </div>
              <div className="manage-progress">
                <div className="manage-progress__numbers">
                  <div>
                    <strong>{funded}%</strong>
                    <span>funded</span>
                  </div>
                  <div>
                    <strong>{formatNumber(project.backersCount)}</strong>
                    <span>backers</span>
                  </div>
                </div>
                <div className="progress">
                  <div className="progress__track">
                    <div className="progress__fill" style={{ width: `${Math.min(100, funded)}%` }} />
                  </div>
                </div>
              </div>
              <div className="manage-facts">
                <div>
                  <span>Launched</span>
                  <strong>{project.launchedAt ? formatDate(project.launchedAt) : "-"}</strong>
                </div>
                <div>
                  <span>Deadline</span>
                  <strong>{formatDate(project.deadline)}</strong>
                </div>
                <div>
                  <span>Currency</span>
                  <strong>{currency}</strong>
                </div>
                <div>
                  <span>Funding model</span>
                  <strong>Goal-based</strong>
                </div>
              </div>
              {project.status === "active" && reachedGoal && (
                <div className="inline-notice inline-notice--success">
                  <CheckCircle2 size={18} />
                  <div>
                    <strong>The goal has been reached.</strong>
                    <span>The campaign is no longer accepting new pledges. Pledges are collected when the campaign is finalized.</span>
                  </div>
                </div>
              )}
              {project.status === "funded" && (
                <div className="inline-notice inline-notice--success">
                  <CheckCircle2 size={18} />
                  <div>
                    <strong>The goal was reached.</strong>
                    <span>Pledges are marked as collected by the finalizer. Time to deliver.</span>
                  </div>
                </div>
              )}
              {project.status === "failed" && (
                <div className="inline-notice inline-notice--warning">
                  <ShieldCheck size={18} />
                  <div>
                    <strong>The campaign ended below its goal.</strong>
                    <span>Because the goal was not reached, pledges have been released.</span>
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="panel">
            <div className="panel__head">
              <div>
                <h2>Backers</h2>
              </div>
              {backerData && <span className="panel__hint">{formatNumber(backerData.total)} total</span>}
            </div>

            {project.status === "draft" ? (
              <EmptyState
                icon={HandCoins}
                title="Backers appear after launch"
                text="Once the campaign is live, every pledge will show up here with the reward chosen and the amount."
                compact
              />
            ) : backersLoading ? (
              <div className="backer-skeleton">
                {[1, 2, 3].map((item) => (
                  <div key={item}>
                    <span className="skeleton skeleton-avatar" />
                    <span className="skeleton skeleton-line" />
                  </div>
                ))}
              </div>
            ) : !backerData?.items?.length ? (
              <EmptyState
                icon={Users}
                title="No backers yet"
                text="Share the campaign with your community. The first pledge is often the hardest, and the most meaningful."
                compact
              />
            ) : (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Backer</th>
                        <th>Amount</th>
                        <th>Reward</th>
                        <th>Status</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {backerData.items.map((item) => {
                        const tier = item.tierId ? tierById.get(item.tierId) : null;
                        return (
                          <tr key={item._id}>
                            <td>
                              <span className="table-person">
                                <Avatar name={item.backerName || "Backer"} size={30} />
                                <strong>{item.backerName || "A backer"}</strong>
                              </span>
                            </td>
                            <td>
                              <strong>{formatMoney(item.amount, currency)}</strong>
                            </td>
                            <td>{tier ? tier.title : "No reward"}</td>
                            <td>
                              <StatusBadge status={item.status} />
                            </td>
                            <td>{formatDate(item.createdAt)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {backerPages > 1 && (
                  <div className="manage-pagination">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => setBackerPage((page) => Math.max(1, page - 1))}
                      disabled={backerPage <= 1}
                    >
                      <ArrowLeft size={15} /> Previous
                    </button>
                    <span>
                      Page {backerPage} of {backerPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => setBackerPage((page) => Math.min(backerPages, page + 1))}
                      disabled={backerPage >= backerPages}
                    >
                      Next <ArrowRight size={15} />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {project.status !== "draft" && (
            <section className="panel">
              <UpdatesSection project={project} isOwner={isOwner || user?.role === "admin"} />
            </section>
          )}
        </div>

        <aside className="manage-side">
          <div className="panel">
            <div className="panel__head panel__head--stack">
              <div>
                <h2>Keep it moving</h2>
              </div>
            </div>
            <div className="manage-actions">
              {project.status === "draft" ? (
                <Link to={`/studio/${project._id}/edit`}>
                  <PencilLine size={17} />
                  <div>
                    <strong>Edit the campaign</strong>
                    <small>Story, rewards and media</small>
                  </div>
                </Link>
              ) : (
                <a href="#updates" onClick={(event) => event.preventDefault()}>
                  <Megaphone size={17} />
                  <div>
                    <strong>Post an update</strong>
                    <small>Share progress with backers</small>
                  </div>
                </a>
              )}
              <Link to={`/projects/${project._id}`}>
                <Eye size={17} />
                <div>
                  <strong>View public page</strong>
                  <small>See it the way backers do</small>
                </div>
              </Link>
              <Link to="/studio/campaigns">
                <Layers3 size={17} />
                <div>
                  <strong>All campaigns</strong>
                  <small>Switch to another idea</small>
                </div>
              </Link>
            </div>
            <div className="manage-share">
              <span>Share the campaign</span>
              <ShareButton className="btn btn--soft btn--block" />
            </div>
          </div>

          <div className="panel">
            <div className="panel__head panel__head--stack">
              <div>
                <h2>At a glance</h2>
              </div>
            </div>
            <div className="facts-list">
              <div>
                <span>Category</span>
                <strong>{project.category}</strong>
              </div>
              <div>
                <span>Location</span>
                <strong>
                  {[project.location?.city, project.location?.country].filter(Boolean).join(", ") || "Not set"}
                </strong>
              </div>
              <div>
                <span>Story sections</span>
                <strong>{(project.story || []).length}</strong>
              </div>
              <div>
                <span>Reward tiers</span>
                <strong>{(project.rewardTiers || []).length}</strong>
              </div>
              <div>
                <span>Created</span>
                <strong>{formatDate(project.createdAt)}</strong>
              </div>
            </div>
          </div>

          {project.status === "draft" && (
            <div className="panel panel--danger">
              <div className="panel__head panel__head--stack">
                <div>
                  <p className="eyebrow">Danger zone</p>
                  <h2>Delete this draft</h2>
                </div>
              </div>
              <p className="danger-copy">
                This removes the draft permanently. Launched campaigns cannot be deleted, so this only works while the
                campaign is still a draft.
              </p>
              <button type="button" className="btn btn--danger btn--block" onClick={() => setDeleteOpen(true)}>
                <Trash2 size={16} /> Delete draft
              </button>
            </div>
          )}
        </aside>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this draft?"
        eyebrow="This cannot be undone"
        size="sm"
      >
        <div className="confirm-panel">
          <p>
            <strong>{project.title}</strong> will be permanently removed from your studio and cannot be recovered.
          </p>
          <div className="button-row button-row--end">
            <button type="button" className="btn btn--ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Keep draft
            </button>
            <button type="button" className="btn btn--danger" onClick={removeCampaign} disabled={deleting}>
              <Trash2 size={16} /> {deleting ? "Deleting…" : "Delete permanently"}
            </button>
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}

function ChecklistItem({ done, text, to, optional = false }) {
  return (
    <li className={done ? "is-done" : ""}>
      {done ? <CheckCircle2 size={19} /> : <Circle size={19} />}
      <span>
        {text}
        {optional && <small> Optional</small>}
      </span>
      {!done && (
        <Link to={to} className="text-link">
          Add
        </Link>
      )}
    </li>
  );
}

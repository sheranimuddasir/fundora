import {
  ArrowLeft,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Compass,
  Flag,
  Globe2,
  HandCoins,
  Layers3,
  MapPin,
  PencilLine,
  Play,
  Share2,
  ShieldCheck,
  Target,
  Users
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, StatusBadge } from "../components/Badge";
import { CommentSection } from "../components/CommentSection";
import { CreatorCard } from "../components/CreatorCard";
import { EmptyState } from "../components/EmptyState";
import { FAQSection } from "../components/FAQSection";
import { ProgressBar } from "../components/ProgressBar";
import { ProjectCard } from "../components/ProjectCard";
import { ProjectCover } from "../components/ProjectCover";
import { PledgeModal } from "../components/PledgeModal";
import { ShareButton } from "../components/ShareButton";
import { DetailSkeleton } from "../components/Skeletons";
import { UpdatesSection } from "../components/UpdatesSection";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { getCategory } from "../lib/constants";
import {
  daysLeftLabel,
  formatDate,
  formatMoney,
  formatNumber,
  hasReachedGoal,
  isDemoMedia,
  percent
} from "../lib/format";
import { useSaved } from "../lib/saved";
import { useFetch } from "../lib/useFetch";

const BASE_TABS = [
  { key: "story", label: "Story" },
  { key: "rewards", label: "Rewards" },
  { key: "updates", label: "Updates" },
  { key: "comments", label: "Comments" },
  { key: "faq", label: "FAQ" }
];

export function ProjectDetail() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const { data: project, loading, error, reload, setData } = useFetch(`/projects/${id}`, [id]);
  const [tab, setTab] = useState("story");
  const [pledgeOpen, setPledgeOpen] = useState(false);
  const [pledgeTier, setPledgeTier] = useState(null);
  const [related, setRelated] = useState([]);
  const [saved, toggleSaved] = useSaved(project?._id);
  const [commentCount, setCommentCount] = useState(null);
  const [updateCount, setUpdateCount] = useState(null);

  const category = getCategory(project?.category);
  const creator = Array.isArray(project?.creator) ? project.creator[0] : project?.creator;
  const isOwner = Boolean(user && project && String(user.id) === String(project.creatorId));
  const isDraft = project?.status === "draft";
  const isClosed =
    !project ||
    project.status !== "active" ||
    (project.deadline && new Date(project.deadline).getTime() <= Date.now());
  const funded = percent(project?.amountRaised, project?.goal);
  const reachedGoal = hasReachedGoal(project);
  const currency = project?.currency || "USD";
  const canManage = isOwner || isAdmin;
  const hasPledged = Boolean(project?.hasPledged);

  useEffect(() => {
    if (!project) return;
    setCommentCount(project.counts?.comments ?? 0);
    setUpdateCount(project.counts?.updates ?? 0);
    document.title = `${project.title} | Fundora`;
    return () => {
      document.title = "Fundora | Back the ideas worth building";
    };
  }, [project?._id, project?.title]);

  useEffect(() => {
    if (!project?.category) return;
    let cancelled = false;
    api
      .get(`/projects?category=${encodeURIComponent(project.category)}&status=active&limit=4`)
      .then((data) => {
        if (!cancelled) {
          setRelated(data.items.filter((item) => item._id !== project._id).slice(0, 3));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [project?.category, project?._id]);

  const tabs = useMemo(
    () =>
      BASE_TABS.map((item) => {
        if (item.key === "rewards") return { ...item, count: project?.rewardTiers?.length || 0 };
        if (item.key === "updates") return { ...item, count: updateCount ?? project?.counts?.updates ?? 0 };
        if (item.key === "comments") return { ...item, count: commentCount ?? project?.counts?.comments ?? 0 };
        if (item.key === "faq") return { ...item, count: project?.faqs?.length || 0 };
        return item;
      }).filter((item) => item.key !== "faq" || (item.count || 0) > 0),
    [project, commentCount, updateCount]
  );

  function openPledge(tierId = null) {
    if (isClosed || reachedGoal) return;
    if (hasPledged) {
      reload();
      return;
    }
    setPledgeTier(tierId);
    setPledgeOpen(true);
  }

  function handlePledged(campaign) {
    setPledgeOpen(false);
    setData((current) =>
      current
        ? {
            ...current,
            amountRaised: campaign.amountRaised,
            backersCount: campaign.backersCount,
            percentFunded: campaign.percentFunded,
            hasPledged: true
          }
        : current
    );
    reload();
  }

  if (loading && (!project || project._id !== id)) return <DetailSkeleton />;

  if (error || !project) {
    const notFound = error?.status === 404;
    return (
      <div className="container page-section">
        <EmptyState
          icon={Compass}
          title={notFound ? "We couldn't find that campaign" : "The campaign could not load"}
          text={
            notFound
              ? "It may have been removed, or the link may be incorrect. Try exploring the feed for something new."
              : error?.message || "Check that the API is running, then try again."
          }
          actionTo="/explore"
          actionLabel="Explore campaigns"
        />
      </div>
    );
  }

  const coverVideo = project.media?.videoUrl && !isDemoMedia(project.media.videoUrl) ? project.media.videoUrl : null;

  return (
    <div className="project-page">
      <div className="container project-breadcrumbs">
        <Link to="/explore" className="back-link">
          <ArrowLeft size={15} /> Explore
        </Link>
        <span>/</span>
        <Link to={`/category/${category?.slug || "#"}`}>{project.category}</Link>
        <span>/</span>
        <span>{project.title}</span>
      </div>

      {isDraft && (
        <div className="container">
          <div className="draft-banner">
            <div>
              <Badge tone="muted" dot>
                Draft preview
              </Badge>
              <strong>Only you can see this campaign right now.</strong>
              <span>Finish the story, add rewards and a cover, then launch when you are ready.</span>
            </div>
            <div className="button-row">
              <Link to={`/studio/${project._id}/edit`} className="btn btn--ghost btn--sm">
                <PencilLine size={15} /> Continue editing
              </Link>
              <Link to={`/studio/${project._id}/manage`} className="btn btn--primary btn--sm">
                Manage & launch
              </Link>
            </div>
          </div>
        </div>
      )}

      <header className="project-header container">
        <div className="project-header__meta">
          <Link to={`/category/${category?.slug || "#"}`} className="category-chip category-chip--solid">
            <span className="category-chip__dot" style={{ background: category?.gradient?.[0] }} />
            {project.category}
          </Link>
          <StatusBadge status={project.status} goalReached={reachedGoal} />
          {project.location?.city && (
            <span className="meta-inline">
              <MapPin size={14} /> {[project.location.city, project.location.country].filter(Boolean).join(", ")}
            </span>
          )}
        </div>
        <h1>{project.title}</h1>
        {project.subtitle && <p className="project-header__subtitle">{project.subtitle}</p>}
        <div className="project-header__creator">
          <span>
            by <strong>{creator?.name || "a Fundora creator"}</strong>
          </span>
          <span className="dot-separator" />
          <span>
            <CalendarDays size={14} /> Created {formatDate(project.createdAt)}
          </span>
          {project.launchedAt && (
            <>
              <span className="dot-separator" />
              <span>Launched {formatDate(project.launchedAt)}</span>
            </>
          )}
        </div>
      </header>

      <div className="container project-gallery">
        <div className="project-gallery__main">
          <ProjectCover project={project} />
          <div className="project-gallery__overlay">
            <span className="gallery-chip">
              {reachedGoal ? <CheckCircle2 size={14} /> : <Clock3 size={14} />}
              {reachedGoal ? "Goal reached" : isClosed ? "Campaign ended" : daysLeftLabel(project.daysLeft)}
            </span>
            <span className="gallery-chip gallery-chip--dark">
              <Users size={14} /> {formatNumber(project.backersCount)} backers
            </span>
          </div>
          {coverVideo && (
            <a href={coverVideo} target="_blank" rel="noreferrer" className="gallery-play">
              <Play size={22} fill="currentColor" /> Watch the pitch
            </a>
          )}
        </div>
      </div>

      <div className="container project-layout">
        <div className="project-main">
          <nav className="project-tabs" aria-label="Campaign sections">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                className={tab === item.key ? "is-active" : ""}
                onClick={() => setTab(item.key)}
              >
                {item.label}
                {item.count !== undefined && <span>{item.count}</span>}
              </button>
            ))}
          </nav>

          {tab === "story" && (
            <div className="project-story">
              {(isClosed || reachedGoal) && (
                <div className={`inline-notice ${project.status === "funded" || reachedGoal ? "inline-notice--success" : "inline-notice--warning"}`}>
                  {project.status === "funded" || reachedGoal ? <CheckCircle2 size={18} /> : <Flag size={18} />}
                  <div>
                    <strong>
                      {project.status === "funded" || reachedGoal
                        ? "This campaign reached its goal."
                        : "This campaign ended without reaching its goal."}
                    </strong>
                    <span>
                      {project.status === "funded"
                        ? "Backers were charged and the creator can now deliver their rewards."
                        : reachedGoal
                          ? "It has reached its funding goal and is no longer accepting new pledges."
                          : "Because the goal was not reached, pledges were released."}
                    </span>
                  </div>
                </div>
              )}

              {(project.story || []).map((section, index) => (
                <section className="story-section" key={`${section.heading}-${index}`}>
                  <div>
                    <h2>{section.heading}</h2>
                    <p>{section.body}</p>
                  </div>
                </section>
              ))}

              {project.budget?.length > 0 && (
                <section className="budget-section">
                  <div className="section-heading section-heading--compact">
                    <div>
                      <h2>Budget breakdown</h2>
                    </div>
                  </div>
                  <div className="budget-list">
                    {project.budget.map((item) => (
                      <div className="budget-row" key={item.label}>
                        <div className="budget-row__label">
                          <span>{item.label}</span>
                          <strong>{item.percent}%</strong>
                        </div>
                        <div className="budget-row__bar">
                          <span style={{ width: `${item.percent}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {project.risks && (
                <section className="risks-section">
                  <div className="section-heading section-heading--compact">
                    <div>
                      <h2>Risks &amp; challenges</h2>
                    </div>
                  </div>
                  <p>{project.risks}</p>
                </section>
              )}

              <CreatorCard creator={creator} />
            </div>
          )}

          {tab === "rewards" && (
            <div className="rewards-tab">
              <div className="section-heading section-heading--compact">
                <div>
                  <h2>Choose a reward</h2>
                  <p className="section-subtitle">Every tier is optional. You can also pledge any amount without a reward.</p>
                </div>
              </div>
              {(project.rewardTiers || []).length === 0 ? (
                <EmptyState
                  icon={HandCoins}
                  title="No reward tiers yet"
                  text="This creator has not added rewards. You can still pledge any amount from the campaign sidebar."
                  compact
                />
              ) : (
                <div className="reward-grid">
                  {project.rewardTiers.map((tier) => {
                    const soldOut = tier.limit != null && tier.claimed >= tier.limit;
                    const disabled = soldOut || isClosed || reachedGoal || isOwner || isAdmin;
                    return (
                      <article className={`reward-card ${soldOut ? "is-sold-out" : ""}`} key={tier.tierId}>
                        <div className="reward-card__top">
                          <span className="reward-card__amount">{formatMoney(tier.minPledge, currency)}</span>
                          <span className="reward-card__label">{tier.title}</span>
                        </div>
                        {tier.description && <p>{tier.description}</p>}
                        <ul className="reward-card__meta">
                          <li>{tier.estimatedDelivery ? `Estimated delivery: ${formatDate(tier.estimatedDelivery, { month: "long", year: "numeric", day: undefined })}` : "Delivery date to be announced"}</li>
                          <li>
                            {soldOut
                              ? "Sold out"
                              : tier.limit != null
                                ? `${formatNumber(tier.claimed)} of ${formatNumber(tier.limit)} claimed`
                                : "Unlimited rewards available"}
                          </li>
                        </ul>
                        <button
                          type="button"
                          className="btn btn--primary btn--block"
                          onClick={() => openPledge(tier.tierId)}
                          disabled={disabled}
                        >
                          {hasPledged
                            ? "Already backed"
                            : soldOut
                              ? "Sold out"
                              : reachedGoal
                                ? "Goal reached"
                                : isClosed
                                  ? "Campaign ended"
                                  : isOwner
                                    ? "Your campaign"
                                    : isAdmin
                                      ? "Admin account"
                                      : `Select ${tier.title}`}
                        </button>
                      </article>
                    );
                  })}
                  <article className="reward-card reward-card--simple">
                    <div className="reward-card__top">
                      <span className="reward-card__amount">Any amount</span>
                      <span className="reward-card__label">Pledge without a reward</span>
                    </div>
                    <p>Just want to see this idea happen? Back it with any amount and follow the journey.</p>
                    <button
                      type="button"
                      className="btn btn--ghost btn--block"
                      onClick={() => openPledge(null)}
                      disabled={isClosed || reachedGoal || isOwner || isAdmin}
                    >
                      {hasPledged ? "Already backed" : reachedGoal ? "Goal reached" : "Pledge without a reward"}
                    </button>
                  </article>
                </div>
              )}
            </div>
          )}

          {tab === "updates" && (
            <UpdatesSection
              project={project}
              isOwner={isOwner}
              onCountChange={(count) => setUpdateCount(count)}
            />
          )}

          {tab === "comments" && (
            <CommentSection
              projectId={project._id}
              disabled={isDraft}
              onCountChange={(count) => setCommentCount(count)}
            />
          )}

          {tab === "faq" && <FAQSection faqs={project.faqs} />}
        </div>

        <aside className="project-sidebar">
          <div className="pledge-card">
            <ProgressBar raised={project.amountRaised} goal={project.goal} />
            <div className="pledge-card__stats">
              <div>
                <strong>{formatNumber(project.backersCount)}</strong>
                <span>
                  <Users size={13} /> backers
                </span>
              </div>
              <div>
                <strong>{isClosed ? "-" : formatNumber(project.daysLeft)}</strong>
                <span>
                  <Clock3 size={13} /> {isClosed ? "ended" : "days left"}
                </span>
              </div>
              <div>
                <strong>{reachedGoal ? "100%" : `${funded}%`}</strong>
                <span>
                  <Target size={13} /> {reachedGoal ? "goal reached" : "funded"}
                </span>
              </div>
            </div>

            {isDraft ? (
              <Link to={`/studio/${project._id}/edit`} className="btn btn--primary btn--lg btn--block">
                <PencilLine size={17} /> Continue editing
              </Link>
            ) : isOwner ? (
              <Link to={`/studio/${project._id}/manage`} className="btn btn--primary btn--lg btn--block">
                <Layers3 size={17} /> Manage your campaign
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--lg btn--block"
                onClick={() => openPledge(null)}
                disabled={isClosed || isAdmin || reachedGoal}
              >
                {reachedGoal
                  ? "Goal reached"
                  : hasPledged
                    ? "You're a backer"
                    : isClosed
                      ? "Campaign ended"
                      : isAdmin
                        ? "Admin accounts cannot pledge"
                        : "Back this project"}
              </button>
            )}

            <p className="pledge-card__note">
              {reachedGoal ? <CheckCircle2 size={14} /> : <ShieldCheck size={14} />}
              {reachedGoal
                ? "This campaign has reached its goal and is no longer accepting new pledges."
                : "You are only charged if the campaign reaches its goal."}
            </p>

            <div className="pledge-card__actions">
              <button type="button" className={`btn btn--ghost btn--sm ${saved ? "is-saved" : ""}`} onClick={toggleSaved}>
                <Bookmark size={15} fill={saved ? "currentColor" : "none"} /> {saved ? "Saved" : "Save"}
              </button>
              <ShareButton title={project.title} text={project.subtitle} />
            </div>

            <div className="pledge-card__creator">
              <span>Campaign by</span>
              <strong>{creator?.name || "Fundora creator"}</strong>
              <span>
                <MapPin size={12} /> {creator?.location || "Location not set"}
              </span>
            </div>
          </div>

          <div className="campaign-facts">
            <h3>Campaign facts</h3>
            <div>
              <span>
                <Globe2 size={14} /> Category
              </span>
              <strong>{project.category}</strong>
            </div>
            <div>
              <span>
                <MapPin size={14} /> Location
              </span>
              <strong>{[project.location?.city, project.location?.country].filter(Boolean).join(", ") || "Not set"}</strong>
            </div>
            <div>
              <span>
                <CalendarDays size={14} /> Deadline
              </span>
              <strong>{formatDate(project.deadline)}</strong>
            </div>
            <div>
              <span>
                <HandCoins size={14} /> Currency
              </span>
              <strong>{currency}</strong>
            </div>
            <div>
              <span>
                <Flag size={14} /> Funding model
              </span>
              <strong>Goal-based</strong>
            </div>
          </div>

          {canManage && !isOwner && (
            <Link to="/admin" className="btn btn--soft btn--block">
              <ShieldCheck size={16} /> Admin console
            </Link>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="container related-projects">
          <div className="section-heading">
            <div>
              <h2>Keep exploring {project.category.toLowerCase()}</h2>
            </div>
            <Link to={`/category/${category?.slug || ""}`} className="text-link">
              View category
            </Link>
          </div>
          <div className="project-grid project-grid--three">
            {related.map((item) => (
              <ProjectCard project={item} key={item._id} />
            ))}
          </div>
        </section>
      )}

      <PledgeModal
        open={pledgeOpen}
        project={project}
        initialTierId={pledgeTier}
        onClose={() => setPledgeOpen(false)}
        onPledged={handlePledged}
      />
    </div>
  );
}

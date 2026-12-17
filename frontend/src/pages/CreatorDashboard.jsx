import {
  BarChart3,
  BookOpen,
  Compass,
  FolderKanban,
  HandCoins,
  Megaphone,
  Rocket,
  TrendingUp,
  Users
} from "lucide-react";
import { Link } from "react-router-dom";
import { DashboardShell } from "../components/DashboardShell";
import { EmptyState } from "../components/EmptyState";
import { StatCard } from "../components/StatCard";
import { StudioCampaignRow } from "../components/StudioCampaignRow";
import { useAuth } from "../context/AuthContext";
import { formatNumber, percent } from "../lib/format";
import { useFetch } from "../lib/useFetch";

export function CreatorDashboard() {
  const { user } = useAuth();
  const { data, loading } = useFetch("/me/projects?limit=50");
  const { data: pledgeData } = useFetch("/me/pledges?limit=1");

  const campaigns = data?.items || [];
  const launched = campaigns.filter((project) => project.status !== "draft");
  const avgFunded = launched.length
    ? Math.round(launched.reduce((total, project) => total + percent(project.amountRaised, project.goal), 0) / launched.length)
    : 0;
  const backers = campaigns.reduce((total, project) => total + (project.backersCount || 0), 0);
  const pledgesMade = pledgeData?.summary
    ? Object.values(pledgeData.summary).reduce((total, item) => total + (item.pledges || 0), 0)
    : 0;

  const recent = campaigns.slice(0, 4);

  return (
    <DashboardShell title={`Welcome back, ${user?.name?.split(" ")[0] || "creator"}.`}>
      <div className="stat-grid">
        <StatCard icon={TrendingUp} label="Average funded" value={`${avgFunded}%`} tone="brand" />
        <StatCard icon={FolderKanban} label="Campaigns" value={formatNumber(data?.total || 0)} tone="violet" />
        <StatCard icon={Users} label="Backers" value={formatNumber(backers)} tone="green" />
        <StatCard icon={HandCoins} label="Pledges made" value={formatNumber(pledgesMade)} tone="amber" />
      </div>

      <div className="studio-home-grid">
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>Recent campaigns</h2>
            </div>
            <Link to="/studio/campaigns" className="text-link">
              View all
            </Link>
          </div>

          {loading ? (
            <div className="studio-list">
              {[1, 2, 3].map((item) => (
                <div className="studio-campaign studio-campaign--skeleton" key={item}>
                  <span className="skeleton skeleton-thumb" />
                  <div>
                    <span className="skeleton skeleton-line skeleton-line--lg" />
                    <span className="skeleton skeleton-line skeleton-line--sm" />
                  </div>
                </div>
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              icon={Rocket}
              title="Your first campaign starts here"
              text="Turn an idea into a campaign with a story, rewards and a goal. You can save it as a draft and launch when it feels ready."
              actionTo="/studio/new"
              actionLabel="Create a campaign"
            />
          ) : (
            <div className="studio-list">
              {recent.map((project) => (
                <StudioCampaignRow key={project._id} project={project} />
              ))}
            </div>
          )}
        </section>

        <aside className="studio-side">
          <div className="panel panel--tint">
            <div className="panel__head panel__head--stack">
              <div>
                <h2>Keep moving</h2>
              </div>
            </div>
            <div className="quick-actions">
              <Link to="/studio/campaigns">
                <span>
                  <FolderKanban size={17} />
                </span>
                <div>
                  <strong>Manage campaigns</strong>
                  <small>Launch, edit or post updates</small>
                </div>
              </Link>
              <Link to="/explore">
                <span>
                  <Compass size={17} />
                </span>
                <div>
                  <strong>Explore other ideas</strong>
                  <small>See what is working in the feed</small>
                </div>
              </Link>
              <Link to="/pledges">
                <span>
                  <HandCoins size={17} />
                </span>
                <div>
                  <strong>Your pledges</strong>
                  <small>Campaigns you have backed</small>
                </div>
              </Link>
            </div>
          </div>

          <div className="panel">
            <div className="panel__head panel__head--stack">
              <div>
                <h2>Small things that help</h2>
              </div>
            </div>
            <ul className="playbook">
              <li>
                <span>
                  <Megaphone size={16} />
                </span>
                <div>
                  <strong>Post updates while you build</strong>
                  <p>Backers love prototypes, decisions and honest timelines. Show the work.</p>
                </div>
              </li>
              <li>
                <span>
                  <BarChart3 size={16} />
                </span>
                <div>
                  <strong>Make the goal realistic</strong>
                  <p>A focused goal is easier to explain and easier to reach than a huge one.</p>
                </div>
              </li>
              <li>
                <span>
                  <BookOpen size={16} />
                </span>
                <div>
                  <strong>Rewrite your story for a stranger</strong>
                  <p>Assume the reader has never heard of you. Start with the problem you are solving.</p>
                </div>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      <div className="studio-banner">
        <div>
          <h3>Your campaign page is a conversation, not a billboard.</h3>
          <p>Answer comments, explain risks and share what changes as you learn. Trust compounds.</p>
        </div>
        <Link to="/how-it-works" className="btn btn--ghost">
          Read the creator guide
        </Link>
      </div>
    </DashboardShell>
  );
}


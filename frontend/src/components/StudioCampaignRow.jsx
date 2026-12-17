import { Eye, PencilLine } from "lucide-react";
import { Link } from "react-router-dom";
import { formatNumber, hasReachedGoal, percent } from "../lib/format";
import { Badge, StatusBadge } from "./Badge";
import { ProjectCover } from "./ProjectCover";

export function StudioCampaignRow({ project }) {
  const progress = percent(project.amountRaised, project.goal);
  const reachedGoal = hasReachedGoal(project);
  return (
    <article className="studio-campaign">
      <Link to={`/projects/${project._id}`} className="studio-campaign__cover">
        <ProjectCover project={project} />
      </Link>
      <div className="studio-campaign__body">
        <div className="studio-campaign__title">
          <div>
            <StatusBadge status={project.status} goalReached={reachedGoal} />
            <h3>
              <Link to={`/projects/${project._id}`}>{project.title}</Link>
            </h3>
          </div>
          <Badge tone="muted">{project.category}</Badge>
        </div>
        <div className="studio-campaign__metrics">
          <span>
            {reachedGoal ? (
              <>
                <strong>100%</strong> goal reached
              </>
            ) : (
              <>
                <strong>{progress}%</strong> funded
              </>
            )}
          </span>
          <span>
            <strong>{formatNumber(project.backersCount)}</strong> backers
          </span>
        </div>
        <div className="progress progress--slim">
          <div className="progress__track">
            <div className="progress__fill" style={{ width: `${Math.min(100, progress)}%` }} />
          </div>
        </div>
      </div>
      <div className="studio-campaign__actions">
        {project.status === "draft" ? (
          <>
            <Link to={`/studio/${project._id}/edit`} className="btn btn--ghost btn--sm">
              <PencilLine size={14} /> Edit
            </Link>
            <Link to={`/studio/${project._id}/manage`} className="btn btn--primary btn--sm">
              Launch
            </Link>
          </>
        ) : (
          <>
            <Link to={`/projects/${project._id}`} className="btn btn--ghost btn--sm">
              <Eye size={14} /> View
            </Link>
            <Link to={`/studio/${project._id}/manage`} className="btn btn--primary btn--sm">
              Manage
            </Link>
          </>
        )}
      </div>
    </article>
  );
}

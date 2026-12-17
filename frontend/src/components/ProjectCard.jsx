import { Bookmark, Clock3, MapPin, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { getCategory } from "../lib/constants";
import { daysLeftLabel, formatNumber, hasReachedGoal, percent } from "../lib/format";
import { useSaved } from "../lib/saved";
import { Badge, StatusBadge } from "./Badge";
import { ProjectCover } from "./ProjectCover";

export function ProjectCard({ project, variant = "grid" }) {
  const [saved, toggleSaved] = useSaved(project?._id);
  const category = getCategory(project?.category);
  const funded = percent(project?.amountRaised, project?.goal);
  const reachedGoal = hasReachedGoal(project);

  if (!project) return null;

  return (
    <article className={`project-card project-card--${variant}`}>
      <div className="project-card__cover-wrap">
        <Link to={`/projects/${project._id}`} className="project-card__cover-link" tabIndex={-1} aria-hidden="true">
          <ProjectCover project={project} />
        </Link>
        <div className="project-card__overlay">
          {project.status && project.status !== "active" ? (
            <StatusBadge status={project.status} />
          ) : (
            <span className="category-chip">
              <span className="category-chip__dot" style={{ background: category?.gradient?.[0] }} />
              {project.category}
            </span>
          )}
          <button
            type="button"
            className={`save-btn ${saved ? "is-saved" : ""}`}
            onClick={toggleSaved}
            aria-label={saved ? "Remove from saved" : "Save campaign"}
            aria-pressed={saved}
          >
            <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
          </button>
        </div>
      </div>

      <div className="project-card__body">
        <div className="project-card__topline">
          {project.location?.city || project.location?.country ? (
            <span className="meta-inline project-card__location">
              <MapPin size={13} />
              <span>{[project.location.city, project.location.country].filter(Boolean).join(", ")}</span>
            </span>
          ) : (
            <span className="meta-inline project-card__location">
              <span>{project.category}</span>
            </span>
          )}
          {project.status === "active" && project.daysLeft != null && (
            <span className={`meta-inline meta-inline--time ${project.daysLeft <= 5 ? "is-urgent" : ""}`}>
              <Clock3 size={13} />
              {daysLeftLabel(project.daysLeft)}
            </span>
          )}
        </div>

        <h3 className="project-card__title">
          <Link to={`/projects/${project._id}`}>{project.title}</Link>
        </h3>

        <div className="project-card__progress">
          <div className="progress progress--slim">
            <div className="progress__track">
              <div
                className={`progress__fill ${project.status === "failed" ? "is-muted" : ""}`}
                style={{ width: `${Math.min(100, funded)}%` }}
              />
            </div>
          </div>
          <div className="project-card__numbers">
            <span>
              <strong>{formatNumber(project.backersCount)}</strong>
              <small>
                <Users size={11} /> backers
              </small>
            </span>
          </div>
        </div>

        <div className="project-card__footer">
          {reachedGoal ? (
            <Badge tone="success">Goal reached</Badge>
          ) : (
            <Badge tone={project.status === "funded" ? "success" : "brand"}>{funded}% funded</Badge>
          )}
          <Link to={`/projects/${project._id}`} className="text-link">
            View campaign
          </Link>
        </div>
      </div>
    </article>
  );
}

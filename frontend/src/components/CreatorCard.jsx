import { BadgeCheck, FolderKanban, HandCoins, MapPin } from "lucide-react";
import { formatNumber } from "../lib/format";
import { Avatar } from "./Avatar";

export function CreatorCard({ creator, compact = false }) {
  if (!creator) return null;
  const name = creator.name || "Fundora creator";
  const location = creator.location || creator.profile?.location;

  return (
    <section className={`creator-card ${compact ? "creator-card--compact" : ""}`}>
      <div className="creator-card__top">
        <Avatar name={name} src={creator.profile?.avatarUrl} size={54} />
        <div>
          <span className="creator-card__label">Campaign by</span>
          <h3>
            {name} <BadgeCheck size={17} className="verified-icon" />
          </h3>
          {location && (
            <span className="creator-card__location">
              <MapPin size={13} /> {location}
            </span>
          )}
        </div>
      </div>
      <div className="creator-card__stats">
        <span>
          <strong>{formatNumber(creator.projectsCreated ?? 0)}</strong>
          <small>
            <FolderKanban size={12} /> campaigns
          </small>
        </span>
        <span>
          <strong>{formatNumber(creator.projectsBacked ?? 0)}</strong>
          <small>
            <HandCoins size={12} /> backed
          </small>
        </span>
      </div>
      {!compact && (
        <p className="creator-card__note">
          Creators on Fundora build in public, share progress with backers, and ship what they promise.
        </p>
      )}
    </section>
  );
}

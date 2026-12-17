import { Bookmark, Compass, SearchX, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { ProjectCard } from "../components/ProjectCard";
import { FeedSkeleton } from "../components/Skeletons";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { clearSavedIds, getSavedIds, SAVED_EVENT } from "../lib/saved";

export function Saved() {
  const toast = useToast();
  const [ids, setIds] = useState(() => getSavedIds());
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(ids.length > 0);
  const key = ids.join(",");

  useEffect(() => {
    const sync = () => setIds(getSavedIds());
    window.addEventListener(SAVED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SAVED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!ids.length) {
      setProjects([]);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
    setLoading(true);
    Promise.all(ids.map((id) => api.get(`/projects/${id}`).catch(() => null)))
      .then((results) => {
        if (!cancelled) setProjects(results.filter(Boolean));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const visible = useMemo(
    () => projects.filter((project) => ids.includes(project._id)),
    [projects, ids]
  );
  const missing = Math.max(0, ids.length - visible.length);

  function clearAll() {
    clearSavedIds();
    setIds([]);
    setProjects([]);
    toast.success("Your saved list is clear. New favourites are one click away.", "Saved list cleared");
  }

  return (
    <div className="saved-page">
      <section className="page-hero page-hero--saved">
        <div className="container">
          <h1>Ideas you did not want to lose.</h1>
          <p>
            Your saved campaigns live here, ready when you are. Revisit the story, compare rewards or make the pledge when
            the moment feels right.
          </p>
          <div className="saved-hero__actions">
            <Link to="/explore" className="btn btn--primary">
              Find more campaigns
            </Link>
            {ids.length > 0 && (
              <button type="button" className="btn btn--ghost" onClick={clearAll}>
                <Trash2 size={16} /> Clear saved list
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="container page-section">
        <div className="saved-toolbar">
          <div>
            <h2>
              {loading ? "Loading saved campaigns" : `${visible.length} saved ${visible.length === 1 ? "campaign" : "campaigns"}`}
            </h2>
          </div>
          <span className="saved-toolbar__note">Saved to your account</span>
        </div>

        {loading ? (
          <FeedSkeleton count={3} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={ids.length > 0 ? SearchX : Bookmark}
            title={ids.length > 0 ? "Those saved campaigns are no longer available" : "Nothing saved yet"}
            text={
              ids.length > 0
                ? "The campaigns may have been removed. Browse the feed to find something new to keep."
                : "Tap the bookmark on any campaign card to keep it here for later."
            }
            actionTo="/explore"
            actionLabel="Explore campaigns"
          />
        ) : (
          <>
            <div className="project-grid project-grid--three">
              {visible.map((project) => (
                <ProjectCard project={project} key={project._id} />
              ))}
            </div>
            {missing > 0 && (
              <p className="saved-missing">
                {missing} saved {missing === 1 ? "campaign is" : "campaigns are"} no longer available.
              </p>
            )}
          </>
        )}

        <div className="saved-tip">
          <span className="saved-tip__icon">
            <Compass size={20} />
          </span>
          <div>
            <h3>Looking for a place to start?</h3>
            <p>Browse by category, sort by what is ending soon, or see what has already reached its goal.</p>
          </div>
          <div className="saved-tip__links">
            <Link to="/#categories" className="btn btn--ghost btn--sm">
              Categories
            </Link>
            <Link to="/explore?sort=ending" className="btn btn--ghost btn--sm">
              Ending soon
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

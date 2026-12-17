import { Megaphone, Plus, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { formatDate, timeAgo } from "../lib/format";
import { EmptyState } from "./EmptyState";

export function UpdatesSection({ project, isOwner = false, onCountChange }) {
  const { user } = useAuth();
  const toast = useToast();
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [composer, setComposer] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    if (!project?._id) return;
    setLoading(true);
    try {
      const data = await api.get(`/projects/${project._id}/updates?limit=20`);
      setUpdates(data.items);
      onCountChange?.(data.total);
    } catch {
      setUpdates([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?._id]);

  const canPost = (isOwner || user?.role === "admin") && project?.status !== "draft";

  async function submit(event) {
    event.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError("Add a title and a body before posting.");
      return;
    }
    setPosting(true);
    setError("");
    try {
      await api.post(`/projects/${project._id}/updates`, { title: title.trim(), body: body.trim() });
      setTitle("");
      setBody("");
      setComposer(false);
      toast.success("Update posted to the campaign page.");
      load();
    } catch (requestError) {
      setError(requestError?.message || "Could not post the update.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <section className="updates" id="updates">
      <div className="section-heading section-heading--compact">
        <div>
          <h2>
            Updates <span className="count-pill">{updates.length}</span>
          </h2>
        </div>
        {canPost && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setComposer((open) => !open)}>
            <Plus size={15} /> {composer ? "Close" : "Post an update"}
          </button>
        )}
      </div>

      {composer && canPost && (
        <form className="update-composer" onSubmit={submit}>
          <div className="update-composer__head">
            <Megaphone size={17} />
            <strong>Share progress with your backers</strong>
          </div>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Update title, e.g. Prototype photos are live"
            maxLength={150}
          />
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="What's new? Share a milestone, a photo link or what happens next."
            rows={4}
            maxLength={10000}
          />
          {error && <div className="form-error">{error}</div>}
          <div className="button-row button-row--end">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setComposer(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary btn--sm" disabled={posting}>
              <Send size={15} /> {posting ? "Posting…" : "Publish update"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="update-skeleton">
          <span className="skeleton skeleton-line skeleton-line--sm" />
          <span className="skeleton skeleton-line skeleton-line--lg" />
          <span className="skeleton skeleton-line" />
        </div>
      ) : updates.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No updates yet"
          text="When the creator has news to share, it will show up here."
          compact
        />
      ) : (
        <div className="update-timeline">
          {updates.map((update, index) => (
            <article className="update-item" key={update._id}>
              <div className="update-item__rail">
                <span className="update-item__dot" />
                {index < updates.length - 1 && <span className="update-item__line" />}
              </div>
              <div className="update-item__body">
                <span className="update-item__date" title={formatDate(update.createdAt)}>
                  {timeAgo(update.createdAt)}
                </span>
                <h3>{update.title}</h3>
                <p>{update.body}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

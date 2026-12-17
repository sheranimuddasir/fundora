import { CornerDownRight, MessageCircle, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { timeAgo } from "../lib/format";
import { Avatar } from "./Avatar";
import { EmptyState } from "./EmptyState";

export function CommentSection({ projectId, disabled = false, onCountChange }) {
  const { user, ready } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [comments, setComments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState("");
  const [parent, setParent] = useState(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  // Groups replies under the top-level comment they belong to, so a reply always
  // appears underneath the comment it answers instead of floating to the top.
  const { threads, byId } = useMemo(() => {
    const map = new Map();
    comments.forEach((comment) => map.set(comment._id, comment));

    function threadRoot(comment) {
      let current = comment;
      const seen = new Set([comment._id]);
      while (current.parentId && map.has(current.parentId) && !seen.has(current.parentId)) {
        current = map.get(current.parentId);
        seen.add(current._id);
      }
      return current;
    }

    const grouped = new Map();
    comments.forEach((comment) => {
      const root = threadRoot(comment);
      if (!grouped.has(root._id)) grouped.set(root._id, { root, replies: [] });
      if (root._id !== comment._id) grouped.get(root._id).replies.push(comment);
    });

    const ordered = [];
    comments.forEach((comment) => {
      const thread = grouped.get(comment._id);
      if (thread && thread.root._id === comment._id) {
        thread.replies.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        ordered.push(thread);
      }
    });

    return { threads: ordered, byId: map };
  }, [comments]);

  async function load(targetPage = 1, append = false) {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const data = await api.get(`/projects/${projectId}/comments?page=${targetPage}&limit=20`);
      setComments((current) => (append ? [...current, ...data.items] : data.items));
      setTotal(data.total);
      setPage(targetPage);
      onCountChange?.(data.total);
    } catch {
      if (!append) setComments([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    if (!projectId) return;
    setPage(1);
    load(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  function startReply(comment) {
    setParent(comment);
    setError("");
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  }

  async function submit(event) {
    event.preventDefault();
    if (!text.trim()) {
      setError("Write a comment first.");
      return;
    }
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/projects/${projectId}`)}`);
      return;
    }
    setPosting(true);
    setError("");
    try {
      await api.post(`/projects/${projectId}/comments`, {
        text: text.trim(),
        ...(parent ? { parentId: parent._id } : {})
      });
      setText("");
      setParent(null);
      toast.success("Your comment is live.");
      await load(1, false);
    } catch (requestError) {
      setError(requestError?.message || "Could not post the comment.");
    } finally {
      setPosting(false);
    }
  }

  function renderComment(comment, isReply = false) {
    const repliedTo = comment.parentId ? byId.get(comment.parentId) : null;
    return (
      <article className={`comment${isReply ? " comment--reply" : ""}`} key={comment._id}>
        <Avatar name={comment.userName || "Backer"} size={40} />
        <div className="comment__body">
          <div className="comment__head">
            <strong>{comment.userName || "Backer"}</strong>
            <span>{timeAgo(comment.createdAt)}</span>
          </div>
          {comment.parentId && (
            <span className="comment__reply-to">
              <CornerDownRight size={12} /> Replying to {repliedTo?.userName || "another comment"}
            </span>
          )}
          <p>{comment.text}</p>
          {!disabled && user && (
            <button type="button" className="comment__reply" onClick={() => startReply(comment)}>
              Reply
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <section className="comments" id="comments">
      <div className="section-heading section-heading--compact">
        <div>
          <h2>
            Comments <span className="count-pill">{total}</span>
          </h2>
        </div>
      </div>

      {disabled ? (
        <div className="inline-notice inline-notice--muted">
          <MessageCircle size={18} />
          <div>
            <strong>Comments open when the campaign launches.</strong>
            <span>This campaign is still a draft.</span>
          </div>
        </div>
      ) : (
        <>
          {ready && !user ? (
            <div className="comment-cta">
              <div>
                <strong>Have a question or want to cheer the creator on?</strong>
                <span>Join the conversation. It takes a moment.</span>
              </div>
              <Link to={`/login?next=${encodeURIComponent(`/projects/${projectId}`)}`} className="btn btn--primary btn--sm">
                Log in to comment
              </Link>
            </div>
          ) : (
            <form className="comment-form" onSubmit={submit}>
              <Avatar name={user?.name || "Guest"} src={user?.profile?.avatarUrl} size={42} />
              <div className="comment-form__body">
                {parent && (
                  <div className="comment-form__replying">
                    <CornerDownRight size={14} />
                    Replying to <strong>{parent.userName || "a backer"}</strong>
                    <button type="button" onClick={() => setParent(null)}>
                      Cancel
                    </button>
                  </div>
                )}
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={parent ? `Reply to ${parent.userName || "this comment"}…` : "Ask a question or share your support…"}
                  rows={3}
                  maxLength={2000}
                />
                <div className="comment-form__footer">
                  <span>{text.length}/2000</span>
                  <button type="submit" className="btn btn--primary btn--sm" disabled={posting || !user}>
                    <Send size={15} /> {posting ? "Posting…" : "Post comment"}
                  </button>
                </div>
                {error && <div className="form-error">{error}</div>}
              </div>
            </form>
          )}

          <div className="comment-list">
            {loading ? (
              <div className="comment-skeleton">
                <span className="skeleton skeleton-avatar" />
                <div>
                  <span className="skeleton skeleton-line skeleton-line--sm" />
                  <span className="skeleton skeleton-line" />
                </div>
              </div>
            ) : comments.length === 0 ? (
              <EmptyState
                icon={MessageCircle}
                title="No comments yet"
                text="Be the first to ask a question or tell the creator why you're backing this idea."
                compact
              />
            ) : (
              threads.map(({ root, replies }) => (
                <div className="comment-thread" key={root._id}>
                  {renderComment(root)}
                  {replies.length > 0 && (
                    <div className="comment-thread__replies">
                      {replies.map((reply) => renderComment(reply, true))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {comments.length < total && (
            <div className="load-more">
              <button type="button" className="btn btn--ghost" onClick={() => load(page + 1, true)} disabled={loadingMore}>
                {loadingMore ? "Loading…" : `Load ${Math.min(20, total - comments.length)} more comments`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

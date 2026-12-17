import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Modal } from "./Modal";

export function AuthPromptModal() {
  const { authPromptOpen, closeAuthPrompt } = useAuth();
  const location = useLocation();
  const next = encodeURIComponent(`${location.pathname}${location.search}`);

  return (
    <Modal open={authPromptOpen} onClose={closeAuthPrompt} title="Log in to save campaigns" size="sm">
      <p className="modal-copy">
        Log in or create a free account to keep this campaign in your saved list and come back to it whenever you like.
      </p>
      <div className="modal__actions">
        <Link to={`/register?next=${next}`} className="btn btn--ghost" onClick={closeAuthPrompt}>
          Create account
        </Link>
        <Link to={`/login?next=${next}`} className="btn btn--primary" onClick={closeAuthPrompt}>
          Log in
        </Link>
      </div>
    </Modal>
  );
}

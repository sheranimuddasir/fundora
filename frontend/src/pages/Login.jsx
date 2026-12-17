import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { useAuth } from "../context/AuthContext";

export function Login() {
  const { login, user, ready } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // Keep fields read-only until the visitor interacts, so the browser does not
  // autofill a saved email or password from an earlier session.
  const [autofillLocked, setAutofillLocked] = useState(true);
  const unlockAutofill = () => setAutofillLocked(false);

  useEffect(() => {
    if (!ready || !user) return;
    if (next) navigate(next, { replace: true });
  }, [ready, user, next, navigate]);

  function destination(account) {
    if (next) return next;
    if (account.role === "admin") return "/admin";
    if (account.role === "creator") return "/studio";
    return "/explore";
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const account = await login(email.trim(), password);
      navigate(destination(account), { replace: true });
    } catch (requestError) {
      setError(requestError?.message || "Could not log in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Log in to Fundora"
      subtitle="Pick up where you left off: saved ideas, live campaigns and the pledges you have made."
      footer={
        <p>
          New to Fundora? <Link to={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}>Create an account</Link>
        </p>
      }
    >
      <form className="auth-form" onSubmit={submit} autoComplete="off">
        <label className="field">
          <span className="field-label">Email address</span>
          <span className="input-with-icon">
            <Mail size={17} />
            <input
              type="email"
              name="fundora-login-email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              onFocus={unlockAutofill}
              placeholder="you@example.com"
              autoComplete="off"
              readOnly={autofillLocked}
              required
            />
          </span>
        </label>

        <label className="field">
          <span className="field-label">Password</span>
          <span className="input-with-icon">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? "text" : "password"}
              name="fundora-login-passphrase"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onFocus={unlockAutofill}
              placeholder="Your password"
              autoComplete="off"
              readOnly={autofillLocked}
              required
            />
            <button
              type="button"
              className="input-icon-btn"
              onClick={() => setShowPassword((show) => !show)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </button>
      </form>
    </AuthShell>
  );
}

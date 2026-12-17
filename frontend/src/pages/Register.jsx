import { Eye, EyeOff, LockKeyhole, Mail, User } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { useAuth } from "../context/AuthContext";

// Mirrors the rule enforced by POST /api/auth/register on the backend.
function passwordProblem(value) {
  if (value.length < 8) return "Password must be at least 8 characters long.";
  if (!/[a-z]/.test(value)) return "Password must include at least one lowercase letter.";
  if (!/[A-Z]/.test(value)) return "Password must include at least one uppercase letter.";
  if (!/\d/.test(value)) return "Password must include at least one number.";
  if (!/[^A-Za-z0-9\s]/.test(value)) return "Password must include at least one special character.";
  return "";
}

export function Register() {
  const { register, user, ready } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [autofillLocked, setAutofillLocked] = useState(true);
  const unlockAutofill = () => setAutofillLocked(false);

  useEffect(() => {
    if (!ready || !user) return;
    if (next) navigate(next, { replace: true });
  }, [ready, user, next, navigate]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Use at least 2 characters for your name.");
      return;
    }
    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const account = await register(name.trim(), email.trim(), password);
      navigate(next || (account.role === "creator" ? "/studio" : "/explore"), { replace: true });
    } catch (requestError) {
      setError(requestError?.message || "Could not create your account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Save the campaigns that catch your eye, pledge when you are ready, and follow the ideas you want to see happen."
      footer={
        <p>
          Already have an account? <Link to={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Log in</Link>
        </p>
      }
    >
      <form className="auth-form" onSubmit={submit} autoComplete="off">
        <label className="field">
          <span className="field-label">Your name</span>
          <span className="input-with-icon">
            <User size={17} />
            <input
              type="text"
              name="fundora-register-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onFocus={unlockAutofill}
              placeholder="First and last name"
              autoComplete="off"
              readOnly={autofillLocked}
              required
            />
          </span>
        </label>

        <label className="field">
          <span className="field-label">Email address</span>
          <span className="input-with-icon">
            <Mail size={17} />
            <input
              type="email"
              name="fundora-register-email"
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
              name="fundora-register-passphrase"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onFocus={unlockAutofill}
              placeholder="Create a strong password"
              autoComplete="new-password"
              readOnly={autofillLocked}
              minLength={8}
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

        <label className="field">
          <span className="field-label">Confirm password</span>
          <span className="input-with-icon">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? "text" : "password"}
              name="fundora-register-confirm"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              onFocus={unlockAutofill}
              placeholder="Repeat your password"
              autoComplete="new-password"
              readOnly={autofillLocked}
              required
            />
          </span>
        </label>

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={submitting}>
          {submitting ? "Creating account…" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}

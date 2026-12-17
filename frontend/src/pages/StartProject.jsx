import { BadgeCheck, CheckCircle2, FileText, HandCoins, Megaphone, Package, Rocket, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const STEPS = [
  {
    title: "Shape the campaign",
    text: "Name your idea, set a goal, add the story, rewards and a cover image. Save it as a draft while you refine it."
  },
  {
    title: "Launch when ready",
    text: "Choose a 1–60 day window. Your campaign appears in the feed and can start collecting pledges."
  },
  {
    title: "Build with your backers",
    text: "Post updates, answer comments and watch funding progress from your creator dashboard."
  }
];

const CREATOR_ABILITIES = [
  {
    icon: FileText,
    title: "Create campaigns",
    text: "Shape an idea with a story, a goal, a cover and up to ten reward tiers."
  },
  {
    icon: Rocket,
    title: "Launch when ready",
    text: "Go live in the feed with a 1–60 day funding window."
  },
  {
    icon: Megaphone,
    title: "Post updates",
    text: "Keep backers close with progress notes and answers in the comments."
  },
  {
    icon: Package,
    title: "Manage rewards and backers",
    text: "See who pledged, which reward they chose and what they are owed."
  },
  {
    icon: HandCoins,
    title: "Track funding",
    text: "Follow funded percentage, backers and progress from your creator studio."
  }
];

export function StartProject() {
  const { user, isAuthed, isCreator, isAdmin, becomeCreator } = useAuth();
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  function openConfirm() {
    setError("");
    setConfirmOpen(true);
  }

  async function confirmUpgrade() {
    setSubmitting(true);
    setError("");
    try {
      await becomeCreator();
      setConfirmOpen(false);
      setOnboardingOpen(true);
    } catch (requestError) {
      setConfirmOpen(false);
      setError(requestError?.message || "Could not switch your account.");
    } finally {
      setSubmitting(false);
    }
  }

  function finishOnboarding() {
    setOnboardingOpen(false);
    toast.success("Your account has been moved to a creator account.", "You're a creator");
  }

  return (
    <div className="start-page">
      <section className="start-hero">
        <div className="container start-hero__inner">
          <h1>Turn your idea into something people can back.</h1>
          <p>
            Fundora gives independent creators a place to tell the full story, find their first believers and build in
            public. No gatekeepers, no complicated setup.
          </p>

          <div className="start-hero__panel">
            {!isAuthed ? (
              <>
                <div>
                  <strong>Create a free account, then upgrade to a creator account in one click.</strong>
                </div>
                <div className="button-row">
                  <Link to="/register?next=/start" className="btn btn--white btn--lg">
                    Create an account
                  </Link>
                  <Link to="/login?next=/start" className="btn btn--ghost-light btn--lg">
                    Log in
                  </Link>
                </div>
              </>
            ) : isAdmin ? (
              <>
                <div>
                  <span className="start-hero__panel-label">Admin account</span>
                  <strong>Admin accounts review the platform. Use an explorer or creator account to launch a campaign.</strong>
                </div>
                <Link to="/admin" className="btn btn--white btn--lg">
                  Open admin console
                </Link>
              </>
            ) : isCreator ? (
              <>
                <div>
                  <span className="start-hero__panel-label">You're a creator</span>
                  <strong>Your studio is ready. Start a new draft or pick up an existing campaign.</strong>
                </div>
                <div className="button-row">
                  <Link to="/studio/new" className="btn btn--white btn--lg">
                    Start a campaign
                  </Link>
                  <Link to="/studio" className="btn btn--ghost-light btn--lg">
                    Open creator studio
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span className="start-hero__panel-label">One quick step</span>
                  <strong>Switch to a creator account to start your campaign. It's free and instant.</strong>
                </div>
                <button type="button" className="btn btn--white btn--lg" onClick={openConfirm} disabled={submitting}>
                  {submitting ? "Switching…" : "Become a creator"}
                </button>
              </>
            )}
          </div>
          {error && <div className="form-error form-error--light">{error}</div>}

          <div className="start-hero__stats">
            <div>
              <strong>Free</strong>
              <span>to start a campaign</span>
            </div>
            <div>
              <strong>1–60 days</strong>
              <span>choose your funding window</span>
            </div>
            <div>
              <strong>Goal-based</strong>
              <span>backers are charged only if you reach the goal</span>
            </div>
          </div>
        </div>
      </section>

      <section className="container page-section">
        <div className="start-intro">
          <h2>Everything you need to run a campaign, in one studio.</h2>
          <p>
            Anyone can browse and back campaigns. A creator account adds the studio on top: build a campaign, launch it,
            post updates and see who backed you.
          </p>
        </div>
        <div className="start-steps">
          {STEPS.map((step) => (
            <article key={step.title} className="start-step">
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container page-section">
        <div className="start-benefits">
          <div className="start-benefits__card">
            <h3>Rewards that fit your idea</h3>
            <p>Create up to 10 reward tiers with minimum pledges, limits and estimated delivery dates.</p>
          </div>
          <div className="start-benefits__card">
            <h3>A dashboard that tells the story</h3>
            <p>See funded percentage, backers and your full campaign list in one place.</p>
          </div>
          <div className="start-benefits__card">
            <h3>Backers who can see the work</h3>
            <p>Updates and comments keep supporters close to the process, not just the launch.</p>
          </div>
          <div className="start-benefits__card">
            <h3>Clear expectations</h3>
            <p>Clear charging rules, a visible deadline and a risks section build trust.</p>
          </div>
        </div>
      </section>

      <section className="container page-section">
        <div className="start-checks">
          <div>
            <h2>A campaign is ready when it has:</h2>
          </div>
          <ul>
            <li>
              <CheckCircle2 size={18} /> A clear title and short subtitle
            </li>
            <li>
              <CheckCircle2 size={18} /> A cover image
            </li>
            <li>
              <CheckCircle2 size={18} /> At least one story section
            </li>
            <li>
              <CheckCircle2 size={18} /> At least one reward tier
            </li>
            <li>
              <BadgeCheck size={18} /> A realistic goal and timeline
            </li>
          </ul>
          <div className="start-checks__cta">
            {isCreator ? (
              <Link to="/studio/new" className="btn btn--primary btn--lg">
                Start your campaign
              </Link>
            ) : isAuthed && !isAdmin ? (
              <button type="button" className="btn btn--primary btn--lg" onClick={openConfirm} disabled={submitting}>
                Become a creator
              </button>
            ) : (
              <Link to={isAuthed ? "/admin" : "/register?next=/start"} className="btn btn--primary btn--lg">
                {isAuthed ? "Open admin console" : "Create an account"}
              </Link>
            )}
          </div>
        </div>
      </section>

      <Modal
        open={confirmOpen}
        onClose={() => (submitting ? null : setConfirmOpen(false))}
        title="Become a creator?"
        size="sm"
      >
        <p className="modal-copy">
          Your account stays the same. You keep your saved campaigns and pledges, and gain the creator studio on top.
        </p>
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={() => setConfirmOpen(false)} disabled={submitting}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={confirmUpgrade} disabled={submitting}>
            {submitting ? "Switching…" : "Yes, become a creator"}
          </button>
        </div>
      </Modal>

      <Modal
        open={onboardingOpen}
        onClose={finishOnboarding}
        title="Here's what you can do now."
        size="lg"
      >
        <p className="modal-copy">
          Your studio is unlocked. Everything below is available from the dashboard, and you can switch back to browsing
          at any time.
        </p>
        <ul className="creator-onboarding__list">
          {CREATOR_ABILITIES.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span className="creator-onboarding__icon">
                <Icon size={18} />
              </span>
              <div>
                <strong>{title}</strong>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="modal__actions">
          <button type="button" className="btn btn--primary" onClick={finishOnboarding}>
            Done
          </button>
        </div>
      </Modal>
    </div>
  );
}

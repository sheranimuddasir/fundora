import { CheckCircle2, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FAQSection } from "../components/FAQSection";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { formatNumber } from "../lib/format";

const BACKER_STEPS = [
  {
    title: "Find something worth backing",
    text: "Browse the feed, follow a category or search for a specific idea. Every campaign has a story, a creator and a clear goal."
  },
  {
    title: "Choose how you want to help",
    text: "Pick a reward tier or pledge any amount without one. You can save a campaign first and decide later."
  },
  {
    title: "Stay close to the build",
    text: "Creators post updates and answer comments. You see the prototypes, the delays and the small wins, not just the launch."
  },
  {
    title: "Know exactly what happens next",
    text: "If the campaign reaches its goal, your pledge is collected and the creator delivers. If it misses, the pledge is released."
  }
];

const CREATOR_STEPS = [
  {
    title: "Write the shortest honest version",
    text: "Start with the problem, the thing you are making and why now. Add a budget and risks while the idea is still fresh."
  },
  {
    title: "Set a focused goal and window",
    text: "Choose 1 to 60 days and a goal you can explain in one sentence. Pledges are only collected if you reach the goal."
  },
  {
    title: "Launch to your first believers",
    text: "Share the campaign with the people most likely to care. The first ten backers are worth more than a thousand impressions."
  },
  {
    title: "Build in public",
    text: "Post updates, answer questions and show the work. Backers are part of the story, not just a transaction."
  }
];

const FAQS = [
  {
    question: "What is Fundora?",
    answer:
      "Fundora is a crowdfunding platform where independent creators raise money for new ideas and backers support the ones they want to see exist."
  },
  {
    question: "When is my pledge actually charged?",
    answer:
      "Only when a campaign reaches its funding goal before the deadline. Until then, your pledge is a commitment, not a payment. If the goal is missed, the pledge is cancelled and nothing is charged."
  },
  {
    question: "Can I change my campaign after launching?",
    answer:
      "You can update the subtitle, location, media, story, risks and FAQs while a campaign is live. The title, goal, currency and reward tiers are locked so backers can trust what they supported."
  },
  {
    question: "Who can see a draft?",
    answer:
      "Only the creator who owns it and platform admins. Drafts are hidden from the public feed, search and campaign URLs. You can launch when the story, cover and at least one reward are ready."
  },
  {
    question: "Can creators back their own campaigns?",
    answer:
      "No. Creators can back other campaigns, but not their own, and each backer can pledge only once per campaign. Admin accounts cannot pledge at all."
  },
  {
    question: "How are campaigns finalized?",
    answer:
      "When the deadline passes, an admin can run the finalizer. Each campaign is closed in its own transaction: funded campaigns become funded, missed campaigns become failed, and every pledge updates with them."
  }
];

export function HowItWorks() {
  const { user } = useAuth();
  const [counts, setCounts] = useState({ active: null, funded: null });

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get("/projects?status=active&limit=1").catch(() => null),
      api.get("/projects?status=funded&limit=1").catch(() => null)
    ]).then(([active, funded]) => {
      if (!cancelled) {
        setCounts({ active: active?.total ?? null, funded: funded?.total ?? null });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="how-page">
      <section className="how-hero">
        <div className="container how-hero__inner">
          <h1>Good ideas need more than a launch. They need people.</h1>
          <p>
            Fundora is a crowdfunding platform for independent creators and the people who want to see their ideas exist.
            Here is the whole loop, without the jargon.
          </p>
          <div className="button-row">
            <Link to="/explore" className="btn btn--white btn--lg">
              Explore campaigns
            </Link>
            <Link to={user?.role === "creator" ? "/studio/new" : "/start"} className="btn btn--ghost-light btn--lg">
              Start a campaign
            </Link>
          </div>
          <div className="how-hero__stats">
            <div>
              <strong>{counts.active === null ? "-" : formatNumber(counts.active)}</strong>
              <span>live campaigns</span>
            </div>
            <div>
              <strong>{counts.funded === null ? "-" : formatNumber(counts.funded)}</strong>
              <span>ideas funded</span>
            </div>
            <div>
              <strong>15</strong>
              <span>creative categories</span>
            </div>
          </div>
        </div>
      </section>

      <section className="container page-section">
        <div className="how-intro">
          <h2>Back something. Build something. Repeat.</h2>
          <p>
            Fundora works because both sides can see the same information: the goal, the deadline, the story, the
            rewards and the risks. No mystery charges, no hidden gatekeepers.
          </p>
        </div>
        <div className="how-paths">
          <article className="how-path how-path--backer">
            <span className="how-path__label">For backers</span>
            <h3>Find the thing you wish existed.</h3>
            <p>Explore independent ideas, back the ones that resonate and follow the creators making them.</p>
            <Link to="/explore" className="text-link">
              Browse the feed
            </Link>
          </article>
          <article className="how-path how-path--creator">
            <span className="how-path__label">For creators</span>
            <h3>Find your first believers.</h3>
            <p>Tell the full story, set a clear goal and invite people into the middle of building.</p>
            <Link to={user?.role === "creator" ? "/studio/new" : "/start"} className="text-link">
              Start your campaign
            </Link>
          </article>
        </div>
      </section>

      <section className="container page-section">
        <div className="how-section-head">
          <h2>If you are backing</h2>
          <p>From first look to first update.</p>
        </div>
        <div className="how-steps">
          {BACKER_STEPS.map((step) => (
            <article className="how-step" key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container page-section">
        <div className="how-section-head">
          <h2>If you are creating</h2>
          <p>From an idea to a campaign page.</p>
        </div>
        <div className="how-steps how-steps--creator">
          {CREATOR_STEPS.map((step) => (
            <article className="how-step" key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="container page-section">
        <div className="goal-rule">
          <div className="goal-rule__copy">
            <h2>Pledges count only when the goal is met.</h2>
            <p>
              A creator sets a goal and a deadline. Backers make pledges. If the goal is reached by the deadline, those
              pledges are collected and the creator delivers. If the goal is missed, nothing is charged and the pledges
              are cancelled.
            </p>
            <Link to="/explore" className="btn btn--primary">
              See it in practice
            </Link>
          </div>
          <div className="goal-rule__diagram">
            <div className="goal-rule__row">
              <span className="goal-rule__badge is-success">
                <CheckCircle2 size={18} /> Goal reached
              </span>
              <div>
                <strong>Pledges collected</strong>
                <span>The campaign becomes funded and backers receive their rewards.</span>
              </div>
            </div>
            <div className="goal-rule__row">
              <span className="goal-rule__badge is-muted">
                <LockKeyhole size={18} /> Goal missed
              </span>
              <div>
                <strong>Nothing is charged</strong>
                <span>Pledges are cancelled and the creator can try again.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container page-section" id="trust">
        <div className="trust-section">
          <div className="trust-section__head">
            <h2>Trust and safety</h2>
            <p>
              Fundora is built around visible information: clear deadlines, stated risks, moderation tools for admins and
              a campaign page that shows the same numbers to everyone.
            </p>
          </div>
          <div className="trust-grid">
            <div className="trust-item">
              <h3>Visible creators</h3>
              <p>Each campaign shows who is behind it, where they are and how many projects they have created.</p>
            </div>
            <div className="trust-item">
              <h3>Charged only on success</h3>
              <p>Backers are only charged when the goal is reached. The rule is printed on every campaign page.</p>
            </div>
            <div className="trust-item">
              <h3>Admins can audit</h3>
              <p>Integrity reports compare campaign totals to pledge records and surface any mismatch.</p>
            </div>
            <div className="trust-item">
              <h3>One pledge per backer</h3>
              <p>Every pledge is tied to a single account, so campaign totals stay honest and easy to review.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="container page-section">
        <div className="how-faq">
          <FAQSection faqs={FAQS} />
        </div>
      </section>
    </div>
  );
}

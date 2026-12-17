import { Check, CheckCircle2, ShieldCheck, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { formatMoney, formatNumber, hasReachedGoal, percent } from "../lib/format";
import { Modal } from "./Modal";
import { ProgressBar } from "./ProgressBar";

export function PledgeModal({ open, project, onClose, onPledged, initialTierId = null }) {
  const { user, isAdmin, refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [tierId, setTierId] = useState(null);
  const [amount, setAmount] = useState("25");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const tiers = project?.rewardTiers || [];
  const selectedTier = tiers.find((tier) => tier.tierId === tierId) || null;
  const currency = project?.currency || "USD";
  const isOwner = user && project && String(user.id) === String(project.creatorId);
  const isClosed =
    !project ||
    project.status !== "active" ||
    (project.deadline && new Date(project.deadline).getTime() <= Date.now());
  const reachedGoal = hasReachedGoal(project);
  const acceptsPledges = !isClosed && !reachedGoal;

  useEffect(() => {
    if (!open || !project) return;
    const requested =
      initialTierId != null
        ? tiers.find((tier) => tier.tierId === initialTierId && (tier.limit == null || tier.claimed < tier.limit))
        : null;
    const firstAvailable = requested || tiers.find((tier) => tier.limit == null || tier.claimed < tier.limit);
    setTierId(firstAvailable?.tierId ?? null);
    setAmount(String(firstAvailable?.minPledge || 25));
    setError("");
    setSubmitting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project?._id, initialTierId]);

  const quickAmounts = useMemo(() => {
    const minimum = Math.max(1, selectedTier?.minPledge || 1);
    const values = [minimum, minimum * 2, Math.max(100, minimum), Math.max(250, minimum * 3)];
    return [...new Set(values)].slice(0, 4);
  }, [selectedTier]);

  function chooseTier(tier) {
    setTierId(tier?.tierId ?? null);
    setAmount(String(tier?.minPledge || 25));
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const numeric = Number(amount);
    if (!Number.isInteger(numeric) || numeric < 1) {
      setError("Enter a whole-dollar amount of at least 1.");
      return;
    }
    if (selectedTier && numeric < selectedTier.minPledge) {
      setError(`This reward starts at ${formatMoney(selectedTier.minPledge, currency)}.`);
      return;
    }
    if (selectedTier?.limit != null && selectedTier.claimed >= selectedTier.limit) {
      setError("That reward tier is sold out. Choose another reward.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await api.post(`/projects/${project._id}/pledges`, {
        amount: numeric,
        tierId: selectedTier ? selectedTier.tierId : null
      });
      onClose?.();
      onPledged?.(result.campaign);
      refreshUser().catch(() => {});
      toast.success("Your pledge was recorded. Thank you for backing this idea.", "You're a backer");
    } catch (requestError) {
      const details = requestError?.details?.length ? ` ${requestError.details.join(" ")}` : "";
      setError(`${requestError?.message || "Could not record the pledge."}${details}`);
    } finally {
      setSubmitting(false);
    }
  }

  function goToLogin() {
    onClose?.();
    navigate(`/login?next=${encodeURIComponent(`/projects/${project._id}`)}`);
  }

  if (!project) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Back this project"
      title={project.title}
      size="lg"
      className="pledge-modal"
    >
      <form className="pledge-form" onSubmit={submit}>
          <div className="pledge-form__intro">
            <div>
              <span className="pledge-form__label">Funded</span>
              <strong>{percent(project.amountRaised, project.goal)}%</strong>
            </div>
            <div>
              <span className="pledge-form__label">Backers</span>
              <strong>{formatNumber(project.backersCount)}</strong>
            </div>
          </div>
          <ProgressBar raised={project.amountRaised} goal={project.goal} label={false} />

          {reachedGoal ? (
            <div className="inline-notice inline-notice--success">
              <CheckCircle2 size={18} />
              <div>
                <strong>This campaign has reached its goal.</strong>
                <span>It is no longer accepting new pledges. Thank you for your support.</span>
              </div>
            </div>
          ) : isClosed ? (
            <div className="inline-notice inline-notice--warning">
              <ShieldCheck size={18} />
              <div>
                <strong>This campaign is no longer accepting pledges.</strong>
                <span>You can still read the story, updates and comments.</span>
              </div>
            </div>
          ) : isAdmin ? (
            <div className="inline-notice inline-notice--warning">
              <ShieldCheck size={18} />
              <div>
                <strong>Admin accounts can review campaigns, but cannot pledge.</strong>
                <span>Use an explorer or creator account to back a project.</span>
              </div>
            </div>
          ) : isOwner ? (
            <div className="inline-notice inline-notice--warning">
              <ShieldCheck size={18} />
              <div>
                <strong>This is your campaign.</strong>
                <span>Creators can back other campaigns, but not their own.</span>
              </div>
            </div>
          ) : !user ? (
            <div className="inline-notice inline-notice--brand">
              <ShieldCheck size={18} />
              <div>
                <strong>Log in to make a pledge.</strong>
                <span>It takes a moment, and your pledge is saved to your account.</span>
              </div>
              <button type="button" className="btn btn--primary btn--sm" onClick={goToLogin}>
                Log in to pledge
              </button>
            </div>
          ) : null}

          {acceptsPledges && !isAdmin && !isOwner && (
            <>
              <div className="pledge-form__field">
                <span className="field-label">Choose a reward</span>
                <div className="tier-picker">
                  {tiers.map((tier) => {
                    const soldOut = tier.limit != null && tier.claimed >= tier.limit;
                    return (
                      <button
                        type="button"
                        key={tier.tierId}
                        className={`tier-option ${tierId === tier.tierId ? "is-selected" : ""} ${soldOut ? "is-sold-out" : ""}`}
                        onClick={() => !soldOut && chooseTier(tier)}
                        disabled={soldOut}
                      >
                        <span className="tier-option__radio">{tierId === tier.tierId && <Check size={13} />}</span>
                        <span className="tier-option__body">
                          <span className="tier-option__top">
                            <strong>{tier.title}</strong>
                            <span>{formatMoney(tier.minPledge, currency)}+</span>
                          </span>
                          {tier.description && <span className="tier-option__desc">{tier.description}</span>}
                          <span className="tier-option__meta">
                            {soldOut
                              ? "Sold out"
                              : tier.limit != null
                                ? `${Math.max(0, tier.limit - tier.claimed)} of ${tier.limit} left`
                                : "Unlimited"}
                            {tier.estimatedDelivery ? ` Estimated ${new Date(tier.estimatedDelivery).toLocaleDateString("en-US", { month: "short", year: "numeric" })}` : ""}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className={`tier-option tier-option--simple ${tierId === null ? "is-selected" : ""}`}
                    onClick={() => chooseTier(null)}
                  >
                    <span className="tier-option__radio">{tierId === null && <Check size={13} />}</span>
                    <span className="tier-option__body">
                      <span className="tier-option__top">
                        <strong>Pledge without a reward</strong>
                        <span>Any amount</span>
                      </span>
                      <span className="tier-option__meta">Just want to support the idea? Every bit helps.</span>
                    </span>
                  </button>
                </div>
              </div>

              <label className="field">
                <span className="field-label">Your pledge</span>
                <span className="money-input">
                  <span>{currency === "USD" ? "$" : currency}</span>
                  <input
                    type="number"
                    min={selectedTier?.minPledge || 1}
                    step="1"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    inputMode="numeric"
                    required
                  />
                  <span className="money-input__currency">{currency}</span>
                </span>
              </label>

              <div className="quick-amounts">
                {quickAmounts.map((value) => (
                  <button type="button" key={value} onClick={() => setAmount(String(value))} className={Number(amount) === value ? "is-active" : ""}>
                    {formatMoney(value, currency, { compact: true })}
                  </button>
                ))}
              </div>

              {error && <div className="form-error">{error}</div>}

              <div className="pledge-form__summary">
                <div>
                  <TrendingUp size={17} />
                  <span>
                    You're pledging <strong>{formatMoney(Number(amount) || 0, currency)}</strong>
                    {selectedTier ? ` for ${selectedTier.title}` : " with no reward"}.
                  </span>
                </div>
              </div>

              <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={submitting || !user}>
                {submitting ? "Recording your pledge…" : !user ? "Log in to pledge" : `Pledge ${formatMoney(Number(amount) || 0, currency)}`}
              </button>
            </>
          )}
      </form>
    </Modal>
  );
}

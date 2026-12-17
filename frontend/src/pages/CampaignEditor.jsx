import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Eye,
  Gift,
  ImagePlus,
  Loader2,
  MapPin,
  PenLine,
  Play,
  Plus,
  Rocket,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  X
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ProjectCover } from "../components/ProjectCover";
import { useToast } from "../context/ToastContext";
import { api, fileDurationSeconds, uploadToCloudinary } from "../lib/api";
import { CATEGORIES, CATEGORY_NAMES, COUNTRIES, CURRENCIES } from "../lib/constants";
import { toDateInput } from "../lib/format";
import { useFetch } from "../lib/useFetch";

const STEPS = [
  { label: "The basics", hint: "Name, goal and category", icon: PenLine },
  { label: "Story & budget", hint: "Why this matters and where money goes", icon: BookOpen },
  { label: "Rewards", hint: "What backers receive, plus FAQs", icon: Gift },
  { label: "Media", hint: "Cover images and a short video", icon: ImagePlus },
  { label: "Review & launch", hint: "Check everything, then go live", icon: Rocket }
];

const SYMBOLS = { USD: "$", EUR: "€", GBP: "£", PKR: "₨" };
const MAX_IMAGES = 4;
const MAX_VIDEO_SECONDS = 15;

const blankStory = () => ({ heading: "", body: "" });
const blankReward = () => ({ title: "", description: "", minPledge: "", limit: "", estimatedDelivery: "" });
const blankFaq = () => ({ question: "", answer: "" });
const blankBudget = () => ({ label: "", percent: "" });

function blankForm() {
  return {
    title: "",
    subtitle: "",
    category: "Technology",
    goal: "",
    currency: "USD",
    city: "",
    country: "Pakistan",
    story: [blankStory()],
    risks: "",
    budget: [],
    rewards: [blankReward()],
    faqs: [],
    media: { images: [], videoUrl: null }
  };
}

function formFromProject(project) {
  if (!project) return blankForm();
  const images = project.media?.images?.length
    ? project.media.images
    : project.media?.coverImageUrl
      ? [project.media.coverImageUrl]
      : [];
  return {
    title: project.title || "",
    subtitle: project.subtitle || "",
    category: project.category || "Technology",
    goal: project.goal ? String(project.goal) : "",
    currency: project.currency || "USD",
    city: project.location?.city || "",
    country: project.location?.country || "Pakistan",
    story: project.story?.length ? project.story.map((section) => ({ heading: section.heading, body: section.body })) : [blankStory()],
    risks: project.risks || "",
    budget: (project.budget || []).map((item) => ({ label: item.label, percent: String(item.percent) })),
    rewards: project.rewardTiers?.length
      ? project.rewardTiers.map((tier) => ({
          title: tier.title,
          description: tier.description || "",
          minPledge: String(tier.minPledge ?? ""),
          limit: tier.limit == null ? "" : String(tier.limit),
          estimatedDelivery: toDateInput(tier.estimatedDelivery)
        }))
      : [blankReward()],
    faqs: (project.faqs || []).map((faq) => ({ question: faq.question, answer: faq.answer })),
    media: { images, videoUrl: project.media?.videoUrl || null }
  };
}

const text = (value) => String(value ?? "").trim();

function FormError({ error, details }) {
  if (!error) return null;
  return (
    <div className="form-error form-error--stack">
      <strong>{error}</strong>
      {details?.length > 0 && (
        <ul>
          {details.map((item, index) => (
            <li key={`${item}-${index}`}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CampaignEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: project, loading, error: loadError } = useFetch(id ? `/projects/${id}` : null, [id]);
  const toast = useToast();

  const [form, setForm] = useState(() => blankForm());
  const [draftId, setDraftId] = useState(null);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [uploading, setUploading] = useState("");
  const [error, setError] = useState("");
  const [details, setDetails] = useState([]);
  const [durationDays, setDurationDays] = useState("30");
  const loadedFor = useRef(null);

  const effectiveId = id || draftId;
  const live = project?.status === "active";
  const isNew = !effectiveId;

  useEffect(() => {
    if (!id) {
      if (loadedFor.current !== "new") {
        loadedFor.current = "new";
        setForm(blankForm());
        setStep(0);
      }
      return;
    }
    if (!project || String(project._id) !== String(id)) return;
    if (loadedFor.current === id) return;
    loadedFor.current = id;
    setForm(formFromProject(project));
    const requested = Number(new URLSearchParams(location.search).get("step"));
    if (Number.isInteger(requested) && requested >= 0 && requested < STEPS.length) setStep(requested);
  }, [id, project, location.search]);

  useEffect(() => {
    document.title = `${isNew ? "New campaign" : form.title || "Edit campaign"} | Fundora Studio`;
  }, [isNew, form.title]);

  const category = CATEGORIES.find((item) => item.name === form.category);
  const currency = form.currency || "USD";

  const storyReady = form.story.some((section) => text(section.heading) && text(section.body));
  const rewardsReady = form.rewards.some((tier) => text(tier.title) && Number(tier.minPledge) >= 1);
  const ready = Boolean(form.title && form.goal && form.media.images.length > 0 && storyReady && rewardsReady);
  const budgetTotal = form.budget.reduce((total, item) => total + (Number(item.percent) || 0), 0);

  const stepDone = useMemo(
    () => [
      Boolean(text(form.title) && Number(form.goal) >= 1 && CATEGORY_NAMES.includes(form.category)),
      (!form.story.some((section) => text(section.heading) || text(section.body)) || storyReady) &&
        (!form.budget.length || budgetTotal === 100),
      (!form.rewards.some((tier) => Object.values(tier).some((value) => text(value))) || rewardsReady) &&
        form.faqs.every((faq) => !text(faq.question) && !text(faq.answer) ? true : text(faq.question) && text(faq.answer)),
      form.media.images.length > 0,
      ready
    ],
    [form, storyReady, rewardsReady, budgetTotal, ready]
  );

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateStory(index, key, value) {
    setForm((current) => ({
      ...current,
      story: current.story.map((section, i) => (i === index ? { ...section, [key]: value } : section))
    }));
  }

  function updateReward(index, key, value) {
    setForm((current) => ({
      ...current,
      rewards: current.rewards.map((tier, i) => (i === index ? { ...tier, [key]: value } : tier))
    }));
  }

  function updateFaq(index, key, value) {
    setForm((current) => ({
      ...current,
      faqs: current.faqs.map((faq, i) => (i === index ? { ...faq, [key]: value } : faq))
    }));
  }

  function updateBudget(index, key, value) {
    setForm((current) => ({
      ...current,
      budget: current.budget.map((item, i) => (i === index ? { ...item, [key]: value } : item))
    }));
  }

  function buildPayload() {
    const errors = [];
    const fields = {};

    const title = text(form.title);
    const subtitle = text(form.subtitle);
    const goal = Number(form.goal);
    const city = text(form.city);
    const country = text(form.country);

    if (!live) {
      if (title.length < 3 || title.length > 120) errors.push("Title must be 3 to 120 characters.");
      if (!CATEGORY_NAMES.includes(form.category)) errors.push("Choose one of the Fundora categories.");
      if (!Number.isInteger(goal) || goal < 1 || goal > 10000000) {
        errors.push("Goal must be a whole number between 1 and 10,000,000.");
      }
      if (!CURRENCIES.some((item) => item.value === form.currency)) errors.push("Choose a supported currency.");
      fields.title = title;
      fields.category = form.category;
      fields.goal = goal;
      fields.currency = form.currency;
    }

    if (subtitle.length > 300) errors.push("Subtitle must be at most 300 characters.");
    fields.subtitle = subtitle;

    if (city.length > 80 || country.length > 80) errors.push("Location fields must be at most 80 characters.");
    fields.location = { ...(city ? { city } : {}), ...(country ? { country } : {}) };

    const story = form.story
      .map((section) => ({ heading: text(section.heading), body: text(section.body) }))
      .filter((section) => section.heading || section.body);
    if (story.length > 20) errors.push("A campaign can have at most 20 story sections.");
    story.forEach((section, index) => {
      if (!section.heading || section.heading.length > 100) {
        errors.push(`Story section ${index + 1} needs a heading of 1 to 100 characters.`);
      }
      if (!section.body || section.body.length > 5000) {
        errors.push(`Story section ${index + 1} needs a body of 1 to 5,000 characters.`);
      }
    });
    if (story.length > 0) fields.story = story;

    const budget = form.budget
      .filter((item) => text(item.label) || text(item.percent))
      .map((item) => ({ label: text(item.label), percent: Number(item.percent) }));
    if (budget.length > 8) errors.push("A budget can have at most 8 lines.");
    let budgetSum = 0;
    budget.forEach((item, index) => {
      if (!item.label || item.label.length > 40) errors.push(`Budget line ${index + 1} needs a label of 1 to 40 characters.`);
      if (!Number.isInteger(item.percent) || item.percent < 0 || item.percent > 100) {
        errors.push(`Budget line ${index + 1} needs a whole-number percentage from 0 to 100.`);
      }
      budgetSum += item.percent || 0;
    });
    if (budget.length > 0 && budgetSum !== 100) errors.push(`Budget percentages must add up to 100 (currently ${budgetSum}).`);
    if (budget.length > 0) fields.budget = budget;

    const rewards = form.rewards
      .filter(
        (tier) =>
          text(tier.title) || text(tier.description) || text(tier.minPledge) || text(tier.limit) || text(tier.estimatedDelivery)
      )
      .map((tier) => ({
        title: text(tier.title),
        description: text(tier.description),
        minPledge: Number(tier.minPledge),
        limit: text(tier.limit) === "" ? null : Number(tier.limit),
        estimatedDelivery: text(tier.estimatedDelivery) || undefined
      }));
    if (rewards.length > 10) errors.push("A campaign can have at most 10 reward tiers.");
    rewards.forEach((tier, index) => {
      if (!tier.title || tier.title.length > 60) errors.push(`Reward ${index + 1} needs a title of 1 to 60 characters.`);
      if (!Number.isInteger(tier.minPledge) || tier.minPledge < 1 || tier.minPledge > 100000) {
        errors.push(`Reward ${index + 1} needs a minimum pledge between 1 and 100,000.`);
      }
      if (tier.limit !== null && (!Number.isInteger(tier.limit) || tier.limit < 1 || tier.limit > 100000)) {
        errors.push(`Reward ${index + 1} limit must be a whole number between 1 and 100,000, or left empty.`);
      }
      if (tier.description.length > 500) errors.push(`Reward ${index + 1} description must be at most 500 characters.`);
      if (tier.estimatedDelivery && Number.isNaN(new Date(tier.estimatedDelivery).getTime())) {
        errors.push(`Reward ${index + 1} has an invalid delivery date.`);
      }
    });
    if (rewards.length > 0) fields.rewardTiers = rewards;

    const faqs = form.faqs
      .map((faq) => ({ question: text(faq.question), answer: text(faq.answer) }))
      .filter((faq) => faq.question || faq.answer);
    if (faqs.length > 20) errors.push("A campaign can have at most 20 FAQs.");
    faqs.forEach((faq, index) => {
      if (!faq.question || faq.question.length > 200) errors.push(`FAQ ${index + 1} needs a question of 1 to 200 characters.`);
      if (!faq.answer || faq.answer.length > 2000) errors.push(`FAQ ${index + 1} needs an answer of 1 to 2,000 characters.`);
    });
    fields.faqs = faqs;

    if (text(form.risks).length > 3000) errors.push("Risks & challenges must be at most 3,000 characters.");
    fields.risks = text(form.risks);

    fields.media = {
      images: form.media.images,
      videoUrl: form.media.videoUrl || null
    };

    return { fields, errors };
  }

  function reportErrors(nextError, nextDetails = []) {
    setError(nextError);
    setDetails(nextDetails);
    window.setTimeout(() => {
      document.querySelector(".form-error--stack")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  }

  async function save({ silent = false } = {}) {
    if (saving) return null;
    setError("");
    setDetails([]);
    const { fields, errors } = buildPayload();
    if (errors.length) {
      reportErrors("A few things need your attention before this can be saved.", errors);
      return null;
    }

    setSaving(true);
    let projectId = effectiveId;
    try {
      if (!projectId) {
        const created = await api.post("/projects", {
          title: fields.title,
          category: fields.category,
          goal: fields.goal
        });
        projectId = created.id;
        setDraftId(projectId);
      }
      await api.patch(`/projects/${projectId}`, fields);
      // Navigate only after the draft is fully written. Loading the editor while the
      // PATCH is still in flight would hydrate the form from the empty placeholder.
      if (!id) navigate(`/studio/${projectId}/edit?step=${step}`, { replace: true });
      if (!silent) {
        if (!id && !draftId) {
          toast.success("Your draft is saved. Keep shaping it whenever you are ready.", "Draft created");
        } else {
          toast.success(live ? "Your campaign changes are live." : "Your draft has been saved.", "Saved");
        }
      }
      return projectId;
    } catch (requestError) {
      reportErrors(
        requestError?.message || "The campaign could not be saved. Please try again.",
        Array.isArray(requestError?.details) ? requestError.details : []
      );
      return null;
    } finally {
      setSaving(false);
    }
  }

  function goStep(next) {
    setError("");
    setDetails([]);
    setStep(next);
    if (effectiveId) navigate(`/studio/${effectiveId}/edit?step=${next}`, { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function continueStep() {
    const { errors } = buildPayload();
    if (errors.length) {
      reportErrors("Finish this part before moving on.", errors);
      return;
    }
    goStep(Math.min(STEPS.length - 1, step + 1));
  }

  async function launch() {
    if (launching) return;
    const days = Number(durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 60) {
      reportErrors("Choose a campaign length between 1 and 60 days.");
      return;
    }
    const projectId = await save({ silent: true });
    if (!projectId) return;
    setLaunching(true);
    setError("");
    setDetails([]);
    try {
      await api.post(`/projects/${projectId}/launch`, { durationDays: days });
      toast.success(`Your campaign is live for the next ${days} days. Share it with your first believers.`, "Campaign launched");
      navigate(`/studio/${projectId}/manage`);
    } catch (requestError) {
      reportErrors(
        requestError?.message || "The campaign could not be launched.",
        Array.isArray(requestError?.details) ? requestError.details : []
      );
    } finally {
      setLaunching(false);
    }
  }

  async function uploadImages(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const room = MAX_IMAGES - form.media.images.length;
    if (room <= 0) {
      reportErrors(`You can add up to ${MAX_IMAGES} images. Remove one before uploading another.`);
      return;
    }
    setUploading("images");
    setError("");
    setDetails([]);
    try {
      for (const file of files.slice(0, room)) {
        if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
          reportErrors("Images must be JPG, PNG or WebP files.");
          continue;
        }
        const url = await uploadToCloudinary(file, "image");
        setForm((current) => ({
          ...current,
          media: { ...current.media, images: [...current.media.images, url] }
        }));
      }
    } catch (requestError) {
      reportErrors(requestError?.message || "The image could not be uploaded.");
    } finally {
      setUploading("");
    }
  }

  async function uploadVideo(file) {
    if (!file) return;
    setUploading("video");
    setError("");
    setDetails([]);
    try {
      if (!/^video\/(mp4|quicktime|webm)$/i.test(file.type)) {
        reportErrors("Videos must be MP4, MOV or WebM files.");
        return;
      }
      const duration = await fileDurationSeconds(file);
      if (duration && duration > MAX_VIDEO_SECONDS + 0.5) {
        reportErrors(`Videos are limited to ${MAX_VIDEO_SECONDS} seconds. This clip is ${Math.ceil(duration)} seconds.`);
        return;
      }
      const url = await uploadToCloudinary(file, "video");
      setForm((current) => ({ ...current, media: { ...current.media, videoUrl: url } }));
      toast.success("Video uploaded. Campaign videos are trimmed to 15 seconds.", "Media added");
    } catch (requestError) {
      reportErrors(requestError?.message || "The video could not be uploaded.");
    } finally {
      setUploading("");
    }
  }

  function removeImage(index) {
    setForm((current) => ({
      ...current,
      media: { ...current.media, images: current.media.images.filter((_, i) => i !== index) }
    }));
  }

  function makeCover(index) {
    setForm((current) => {
      const images = [...current.media.images];
      const [picked] = images.splice(index, 1);
      return { ...current, media: { ...current.media, images: [picked, ...images] } };
    });
  }

  if (id && loading) {
    return (
      <div className="editor-page">
        <div className="container">
          <div className="editor-loading">
            <span className="skeleton skeleton-line skeleton-line--sm" />
            <span className="skeleton skeleton-line skeleton-line--lg" />
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line" />
          </div>
        </div>
      </div>
    );
  }

  if (id && (loadError || !project)) {
    return (
      <div className="container page-section">
        <div className="empty-state">
          <span className="empty-state__icon">
            <ShieldCheck size={24} />
          </span>
          <h3>This campaign could not be opened</h3>
          <p>
            {loadError?.status === 403 || loadError?.status === 404
              ? "It may not belong to your account, or it may have been removed."
              : loadError?.message || "Check that the API is running and try again."}
          </p>
          <Link to="/studio/campaigns" className="btn btn--primary">
            Back to your campaigns
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="editor-page">
      <div className="container">
        <div className="editor-topbar">
          <Link to={effectiveId ? "/studio/campaigns" : "/studio"} className="back-link">
            <ArrowLeft size={15} /> {effectiveId ? "Back to campaigns" : "Back to studio"}
          </Link>
          <div className="editor-topbar__actions">
            {effectiveId && (
              <Link to={`/projects/${effectiveId}`} className="text-link">
                <Eye size={15} /> Preview campaign
              </Link>
            )}
            {project?.status && <span className={`badge badge--${live ? "brand" : "muted"}`}>{live ? "Live campaign" : "Draft"}</span>}
          </div>
        </div>

        <header className="editor-header">
          <div>
            {live && <p className="eyebrow">Live campaign editor</p>}
            <h1>{isNew ? "Start something worth backing." : form.title || "Edit your campaign"}</h1>
            <p>
              {live
                ? "Your campaign is live. You can update the story, media and FAQs without losing your progress."
                : "Take your time. A clear story, an honest budget and a reward people want are worth more than a rushed launch."}
            </p>
          </div>
          <div className="editor-header__actions">
            <button type="button" className="btn btn--ghost" onClick={() => save()} disabled={saving || launching}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              {saving ? "Saving…" : live ? "Save changes" : "Save draft"}
            </button>
          </div>
        </header>

        {live && (
          <div className="inline-notice inline-notice--brand">
            <ShieldCheck size={18} />
            <div>
              <strong>Some fields are locked after launch.</strong>
              <span>Title, goal, currency and reward tiers cannot be changed once a campaign is live. Story, media, FAQs and risks can.</span>
            </div>
          </div>
        )}

        <FormError error={error} details={details} />

        <div className="editor-layout">
          <aside className="editor-steps">
            <ol>
              {STEPS.map((item, index) => (
                <li key={item.label}>
                  <button
                    type="button"
                    className={`editor-step ${step === index ? "is-active" : ""} ${stepDone[index] ? "is-done" : ""}`}
                    onClick={() => goStep(index)}
                    aria-current={step === index ? "step" : undefined}
                  >
                    <span className="editor-step__number">
                      {stepDone[index] && step !== index ? <Check size={14} /> : String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="editor-step__label">
                      <strong>{item.label}</strong>
                      <small>{item.hint}</small>
                    </span>
                    <item.icon size={17} className="editor-step__icon" />
                  </button>
                </li>
              ))}
            </ol>
            <div className="editor-tip">
              <ShieldCheck size={16} />
              <div>
                <strong>Drafts are private</strong>
                <p>Only you can see this campaign until you launch it.</p>
              </div>
            </div>
          </aside>

          <main className="editor-panel">
            {step === 0 && (
              <div className="editor-section">
                <div className="editor-section__head">
                  <div>
                    <h2>The basics</h2>
                    <p>Start with the shortest version of your idea. You can make it richer later.</p>
                  </div>
                </div>

                <div className="field-grid">
                  <label className="field field--full">
                    <span className="field-label">
                      Campaign title <em>Required</em>
                    </span>
                    <input
                      value={form.title}
                      onChange={(event) => update("title", event.target.value)}
                      placeholder="A clear, specific name for your idea"
                      maxLength={120}
                      disabled={live}
                    />
                    <span className="field-hint">
                      <span>{form.title.length}/120</span>
                      <span>Example: “A foldable desk lamp for small apartments”</span>
                    </span>
                  </label>

                  <label className="field field--full">
                    <span className="field-label">Short subtitle</span>
                    <textarea
                      value={form.subtitle}
                      onChange={(event) => update("subtitle", event.target.value)}
                      placeholder="One sentence that makes a stranger want to read more."
                      rows={2}
                      maxLength={300}
                    />
                    <span className="field-hint">
                      <span>{form.subtitle.length}/300</span>
                    </span>
                  </label>

                  <label className="field">
                    <span className="field-label">Category</span>
                    <select value={form.category} onChange={(event) => update("category", event.target.value)} disabled={live}>
                      {CATEGORIES.map((item) => (
                        <option value={item.name} key={item.slug}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    <span className="field-hint">{category?.tagline}</span>
                  </label>

                  <label className="field">
                    <span className="field-label">Funding goal</span>
                    <span className="money-input">
                      <span>{SYMBOLS[currency]}</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={form.goal}
                        onChange={(event) => update("goal", event.target.value)}
                        placeholder="5000"
                        disabled={live}
                        inputMode="numeric"
                      />
                      <span className="money-input__currency">{currency}</span>
                    </span>
                    <span className="field-hint">A focused goal is easier to explain and easier to reach.</span>
                  </label>

                  <label className="field">
                    <span className="field-label">Currency</span>
                    <select value={form.currency} onChange={(event) => update("currency", event.target.value)} disabled={live}>
                      {CURRENCIES.map((item) => (
                        <option value={item.value} key={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span className="field-label">City</span>
                    <span className="input-with-icon">
                      <MapPin size={16} />
                      <input
                        value={form.city}
                        onChange={(event) => update("city", event.target.value)}
                        placeholder="Lahore"
                        maxLength={80}
                      />
                    </span>
                  </label>

                  <label className="field">
                    <span className="field-label">Country</span>
                    <select value={form.country} onChange={(event) => update("country", event.target.value)}>
                      <option value="">Not specified</option>
                      {COUNTRIES.map((name) => (
                        <option value={name} key={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="editor-note">
                  <PenLine size={17} />
                  <p>
                    <strong>Tip:</strong> Write the title for someone scrolling quickly. Concrete beats clever: “A
                    handmade ceramic mug that keeps coffee hot” works harder than “Warmth, reimagined”.
                  </p>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="editor-section">
                <div className="editor-section__head">
                  <div>
                    <h2>Story &amp; budget</h2>
                    <p>Explain the problem, your plan and what the money will make possible.</p>
                  </div>
                </div>

                <div className="repeat-list">
                  {form.story.map((section, index) => (
                    <article className="repeat-card" key={index}>
                      <div className="repeat-card__head">
                        <strong>Story section {index + 1}</strong>
                        {form.story.length > 1 && (
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            onClick={() => update("story", form.story.filter((_, i) => i !== index))}
                            aria-label={`Remove story section ${index + 1}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                      <label className="field">
                        <span className="field-label">Heading</span>
                        <input
                          value={section.heading}
                          onChange={(event) => updateStory(index, "heading", event.target.value)}
                          placeholder="The problem worth solving"
                          maxLength={100}
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">Body</span>
                        <textarea
                          value={section.body}
                          onChange={(event) => updateStory(index, "body", event.target.value)}
                          placeholder="Tell the story in your own voice. What exists today? What are you making? Why now?"
                          rows={6}
                          maxLength={5000}
                        />
                        <span className="field-hint">
                          <span>{section.body.length}/5000</span>
                        </span>
                      </label>
                    </article>
                  ))}
                </div>

                {form.story.length < 20 && (
                  <button type="button" className="btn btn--ghost" onClick={() => update("story", [...form.story, blankStory()])}>
                    <Plus size={16} /> Add another story section
                  </button>
                )}

                <div className="editor-divider" />

                <div className="editor-subhead">
                  <div>
                    <h3>Where the money goes</h3>
                    <p>Optional, but a simple budget builds a lot of trust. Percentages must add up to 100.</p>
                  </div>
                  <span className={`budget-total ${form.budget.length > 0 && budgetTotal !== 100 ? "is-warning" : ""}`}>
                    {budgetTotal}% / 100%
                  </span>
                </div>

                <div className="budget-editor">
                  {form.budget.map((item, index) => (
                    <div className="budget-editor__row" key={index}>
                      <input
                        value={item.label}
                        onChange={(event) => updateBudget(index, "label", event.target.value)}
                        placeholder="Production, rewards, shipping…"
                        maxLength={40}
                        aria-label={`Budget line ${index + 1} label`}
                      />
                      <div className="budget-editor__percent">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={item.percent}
                          onChange={(event) => updateBudget(index, "percent", event.target.value)}
                          aria-label={`Budget line ${index + 1} percent`}
                        />
                        <span>%</span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        onClick={() => update("budget", form.budget.filter((_, i) => i !== index))}
                        aria-label={`Remove budget line ${index + 1}`}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                  {form.budget.length < 8 && (
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => update("budget", [...form.budget, blankBudget()])}>
                      <Plus size={15} /> Add budget line
                    </button>
                  )}
                </div>

                <div className="editor-divider" />

                <label className="field">
                  <span className="field-label">Risks &amp; challenges</span>
                  <textarea
                    value={form.risks}
                    onChange={(event) => update("risks", event.target.value)}
                    placeholder="What could change, what is uncertain, and how will you handle it? Honesty builds trust."
                    rows={5}
                    maxLength={3000}
                  />
                  <span className="field-hint">
                    <span>{form.risks.length}/3000</span>
                    <span>Backers appreciate knowing what might be hard.</span>
                  </span>
                </label>
              </div>
            )}

            {step === 2 && (
              <div className="editor-section">
                <div className="editor-section__head">
                  <div>
                    <h2>Rewards &amp; questions</h2>
                    <p>Give people a reason to pledge, and answer the questions they will ask anyway.</p>
                  </div>
                </div>

                <div className="repeat-list">
                  {form.rewards.map((tier, index) => (
                    <article className="repeat-card repeat-card--reward" key={index}>
                      <div className="repeat-card__head">
                        <strong>Reward tier {index + 1}</strong>
                        {form.rewards.length > 1 && (
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            onClick={() => update("rewards", form.rewards.filter((_, i) => i !== index))}
                            aria-label={`Remove reward ${index + 1}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                      <div className="field-grid">
                        <label className="field">
                          <span className="field-label">Reward title</span>
                          <input
                            value={tier.title}
                            onChange={(event) => updateReward(index, "title", event.target.value)}
                            placeholder="Early bird: the first edition"
                            maxLength={60}
                          />
                        </label>
                        <label className="field">
                          <span className="field-label">Minimum pledge</span>
                          <span className="money-input">
                            <span>{SYMBOLS[currency]}</span>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={tier.minPledge}
                              onChange={(event) => updateReward(index, "minPledge", event.target.value)}
                              placeholder="25"
                              inputMode="numeric"
                            />
                            <span className="money-input__currency">{currency}</span>
                          </span>
                        </label>
                        <label className="field field--full">
                          <span className="field-label">Description</span>
                          <textarea
                            value={tier.description}
                            onChange={(event) => updateReward(index, "description", event.target.value)}
                            placeholder="What exactly does the backer receive? Include shipping notes if relevant."
                            rows={3}
                            maxLength={500}
                          />
                        </label>
                        <label className="field">
                          <span className="field-label">Quantity limit</span>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={tier.limit}
                            onChange={(event) => updateReward(index, "limit", event.target.value)}
                            placeholder="Unlimited"
                            inputMode="numeric"
                          />
                          <span className="field-hint">Leave empty for unlimited.</span>
                        </label>
                        <label className="field">
                          <span className="field-label">Estimated delivery</span>
                          <input
                            type="date"
                            value={tier.estimatedDelivery}
                            onChange={(event) => updateReward(index, "estimatedDelivery", event.target.value)}
                          />
                        </label>
                      </div>
                    </article>
                  ))}
                </div>

                {form.rewards.length < 10 && (
                  <button type="button" className="btn btn--ghost" onClick={() => update("rewards", [...form.rewards, blankReward()])}>
                    <Plus size={16} /> Add reward tier
                  </button>
                )}

                <div className="editor-divider" />

                <div className="editor-subhead">
                  <div>
                    <h3>Frequently asked questions</h3>
                    <p>Optional. Add the questions you keep answering in your DMs.</p>
                  </div>
                </div>

                <div className="faq-editor">
                  {form.faqs.map((faq, index) => (
                    <div className="faq-editor__row" key={index}>
                      <div className="faq-editor__fields">
                        <input
                          value={faq.question}
                          onChange={(event) => updateFaq(index, "question", event.target.value)}
                          placeholder="A question backers might ask"
                          maxLength={200}
                          aria-label={`FAQ ${index + 1} question`}
                        />
                        <textarea
                          value={faq.answer}
                          onChange={(event) => updateFaq(index, "answer", event.target.value)}
                          placeholder="A clear, honest answer"
                          rows={2}
                          maxLength={2000}
                          aria-label={`FAQ ${index + 1} answer`}
                        />
                      </div>
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        onClick={() => update("faqs", form.faqs.filter((_, i) => i !== index))}
                        aria-label={`Remove FAQ ${index + 1}`}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                  {form.faqs.length < 20 && (
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => update("faqs", [...form.faqs, blankFaq()])}>
                      <Plus size={15} /> Add a question
                    </button>
                  )}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="editor-section">
                <div className="editor-section__head">
                  <div>
                    <h2>Media</h2>
                    <p>The first image becomes your cover. Add up to four images and one short video.</p>
                  </div>
                </div>

                <div className="media-upload">
                  <div className="media-upload__head">
                    <div>
                      <h3>Campaign images</h3>
                      <p>JPG, PNG or WebP. {MAX_IMAGES - form.media.images.length} slot{MAX_IMAGES - form.media.images.length === 1 ? "" : "s"} left.</p>
                    </div>
                    <label className={`btn btn--ghost btn--sm ${uploading === "images" || form.media.images.length >= MAX_IMAGES ? "is-disabled" : ""}`}>
                      {uploading === "images" ? <Loader2 size={15} className="spin" /> : <Upload size={15} />}
                      {uploading === "images" ? "Uploading…" : "Upload images"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        hidden
                        disabled={uploading === "images" || form.media.images.length >= MAX_IMAGES}
                        onChange={(event) => {
                          uploadImages(event.target.files);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  </div>

                  {form.media.images.length === 0 ? (
                    <label className="media-drop">
                      <ImagePlus size={26} />
                      <strong>Add a cover image</strong>
                      <span>This is the first thing people see in the feed. Choose something clear and specific.</span>
                      <span className="btn btn--soft btn--sm">Choose an image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        disabled={uploading === "images"}
                        onChange={(event) => {
                          uploadImages(event.target.files);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  ) : (
                    <div className="media-grid">
                      {form.media.images.map((url, index) => (
                        <figure className={`media-tile ${index === 0 ? "is-cover" : ""}`} key={url}>
                          <img src={url} alt={`Campaign media ${index + 1}`} />
                          {index === 0 && <span className="media-tile__badge">Cover</span>}
                          <div className="media-tile__actions">
                            {index !== 0 && (
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => makeCover(index)}>
                                Make cover
                              </button>
                            )}
                            <button type="button" className="icon-btn" onClick={() => removeImage(index)} aria-label="Remove image">
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </figure>
                      ))}
                    </div>
                  )}
                </div>

                <div className="media-upload">
                  <div className="media-upload__head">
                    <div>
                      <h3>Campaign video</h3>
                      <p>Optional. MP4, MOV or WebM, up to {MAX_VIDEO_SECONDS} seconds.</p>
                    </div>
                    {form.media.videoUrl && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => update("media", { ...form.media, videoUrl: null })}
                      >
                        <Trash2 size={15} /> Remove video
                      </button>
                    )}
                  </div>

                  {form.media.videoUrl ? (
                    <div className="media-video">
                      <video src={form.media.videoUrl} controls preload="metadata" />
                    </div>
                  ) : (
                    <label className="media-drop media-drop--video">
                      {uploading === "video" ? <Loader2 size={26} className="spin" /> : <Play size={26} />}
                      <strong>{uploading === "video" ? "Uploading your video…" : "Add a short pitch video"}</strong>
                      <span>Talk through the idea for 15 seconds. Keep it natural, not over-produced.</span>
                      <span className="btn btn--soft btn--sm">Choose a video</span>
                      <input
                        type="file"
                        accept="video/mp4,video/quicktime,video/webm"
                        hidden
                        disabled={uploading === "video"}
                        onChange={(event) => {
                          uploadVideo(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>

              </div>
            )}

            {step === 4 && (
              <div className="editor-section">
                <div className="editor-section__head">
                  <div>
                    <h2>Review &amp; launch</h2>
                    <p>One last check. When you launch, your campaign becomes public and the clock starts.</p>
                  </div>
                </div>

                <div className="review-card">
                  <div className="review-card__cover">
                    <ProjectCover
                      project={{
                        title: form.title,
                        category: form.category,
                        media: { ...form.media, coverImageUrl: form.media.images[0] || null }
                      }}
                    />
                  </div>
                  <div className="review-card__body">
                    <span className="badge badge--brand">{form.category}</span>
                    <h3>{form.title || "Your campaign title"}</h3>
                    <p>{form.subtitle || "Your short subtitle will appear here."}</p>
                    <div className="review-card__numbers">
                      <span>
                        <strong>{form.media.images.length}</strong>
                        <small>images</small>
                      </span>
                      <span>
                        <strong>{form.rewards.filter((tier) => text(tier.title)).length}</strong>
                        <small>reward tiers</small>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="readiness">
                  <h3>Before you launch</h3>
                  <ul>
                    <CheckLine done={Boolean(form.title && Number(form.goal) >= 1)} text="A title and a realistic goal" />
                    <CheckLine done={form.media.images.length > 0} text="At least one cover image" />
                    <CheckLine done={storyReady} text="At least one complete story section" />
                    <CheckLine done={rewardsReady} text="At least one complete reward tier" />
                    <CheckLine done={!form.budget.length || budgetTotal === 100} text="Budget percentages add up to 100 (optional)" />
                  </ul>
                </div>

                {!live ? (
                  <div className="launch-box">
                    <div>
                      <h3>Set your funding window</h3>
                      <p>Campaigns can run for 1 to 60 days. Backers are only charged if you reach the goal.</p>
                    </div>
                    <label className="field launch-box__field">
                      <span className="field-label">Campaign length</span>
                      <div className="days-input">
                        <input
                          type="number"
                          min="1"
                          max="60"
                          step="1"
                          value={durationDays}
                          onChange={(event) => setDurationDays(event.target.value)}
                          inputMode="numeric"
                        />
                        <span>days</span>
                      </div>
                    </label>
                  </div>
                ) : (
                  <div className="inline-notice inline-notice--success">
                    <CheckCircle2 size={18} />
                    <div>
                      <strong>This campaign is already live.</strong>
                      <span>Use the manage page to post updates and see your backers.</span>
                    </div>
                  </div>
                )}

                {!ready && !live && (
                  <p className="review-hint">Complete the checks above to launch. You can always save a draft and come back.</p>
                )}
              </div>
            )}

            <div className="editor-footer">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => goStep(Math.max(0, step - 1))}
                disabled={step === 0}
              >
                <ArrowLeft size={16} /> Back
              </button>
              <div className="editor-footer__right">
                <button type="button" className="btn btn--ghost" onClick={() => save()} disabled={saving || launching}>
                  <Save size={16} /> {saving ? "Saving…" : live ? "Save changes" : "Save draft"}
                </button>
                {step < STEPS.length - 1 ? (
                  <button type="button" className="btn btn--primary" onClick={continueStep}>
                    Continue
                  </button>
                ) : (
                  !live && (
                    <button type="button" className="btn btn--primary" onClick={launch} disabled={!ready || saving || launching}>
                      <Rocket size={16} /> Launch
                    </button>
                  )
                )}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function CheckLine({ done, text }) {
  return (
    <li className={done ? "is-done" : ""}>
      {done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
      <span>{text}</span>
    </li>
  );
}

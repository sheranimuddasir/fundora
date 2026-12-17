const SYMBOLS = { USD: "$", EUR: "€", GBP: "£", PKR: "₨" };

export function formatMoney(value, currency = "USD", opts = {}) {
  const amount = Number(value) || 0;
  const { compact = false, decimals = 0 } = opts;
  if (compact && Math.abs(amount) >= 1000) {
    const units = [
      { limit: 1_000_000_000, suffix: "B" },
      { limit: 1_000_000, suffix: "M" },
      { limit: 1_000, suffix: "K" }
    ];
    const unit = units.find((u) => Math.abs(amount) >= u.limit);
    const scaled = amount / unit.limit;
    return `${SYMBOLS[currency] || ""}${scaled.toFixed(scaled >= 10 ? 0 : 1).replace(/\.0$/, "")}${unit.suffix}`;
  }
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(amount);
  } catch {
    return `${SYMBOLS[currency] || ""}${Math.round(amount).toLocaleString()}`;
  }
}

export function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Number(value) || 0);
}

export function formatDate(value, opts = {}) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...opts
  });
}

export function formatMonth(value) {
  if (!value) return "-";
  const [year, month] = String(value).split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function timeAgo(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.max(1, Math.floor((Date.now() - date.getTime()) / 1000));
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60]
  ];
  for (const [unit, size] of units) {
    if (seconds >= size) {
      const count = Math.floor(seconds / size);
      return `${count} ${unit}${count > 1 ? "s" : ""} ago`;
    }
  }
  return "just now";
}

export function daysLeftLabel(days) {
  if (days === null || days === undefined) return "";
  if (days <= 0) return "Campaign ended";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export function percent(value, total) {
  if (!total) return 0;
  return Math.round((Number(value) / Number(total)) * 1000) / 10;
}

export function hasReachedGoal(project) {
  const goal = Number(project?.goal);
  const raised = Number(project?.amountRaised);
  return goal > 0 && raised >= goal;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${formatNumber(count)} ${count === 1 ? singular : pluralForm}`;
}

export function truncate(text, length = 120) {
  if (!text) return "";
  return text.length > length ? `${text.slice(0, length).trim()}…` : text;
}

export function isDemoMedia(url) {
  return !url || url.includes("crowdfund-demo");
}

export function toDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function slugToCategory(slug) {
  return slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : "";
}

export function scrollTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

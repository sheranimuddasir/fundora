export const CATEGORIES = [
  {
    name: "Art",
    slug: "art",
    tagline: "Murals, sculpture & bold visual work",
    description: "Independent artists turning raw ideas into pieces you can live with.",
    gradient: ["#ff8a65", "#ffd166"],
    tint: "#fff4ef"
  },
  {
    name: "Comics",
    slug: "comics",
    tagline: "Graphic novels & illustrated worlds",
    description: "Sequential art, zines and character-driven stories from independent makers.",
    gradient: ["#7c3aed", "#f472b6"],
    tint: "#f6f1ff"
  },
  {
    name: "Crafts",
    slug: "crafts",
    tagline: "Handmade objects, made to last",
    description: "Pottery, woodwork and slow-made goods from studios and workshops.",
    gradient: ["#d97706", "#fcd34d"],
    tint: "#fff8eb"
  },
  {
    name: "Dance",
    slug: "dance",
    tagline: "Movement, performance & new stages",
    description: "Companies, festivals and choreographers bringing movement to more people.",
    gradient: ["#ec4899", "#f9a8d4"],
    tint: "#fff1f7"
  },
  {
    name: "Design",
    slug: "design",
    tagline: "Objects & tools designed for living",
    description: "Product, industrial and everyday design with a point of view.",
    gradient: ["#00a5ff", "#7dd3fc"],
    tint: "#eef9ff"
  },
  {
    name: "Fashion",
    slug: "fashion",
    tagline: "Independent labels & wearable ideas",
    description: "Small-batch clothing, accessories and collections made with intent.",
    gradient: ["#1e293b", "#64748b"],
    tint: "#f3f5f8"
  },
  {
    name: "Film",
    slug: "film",
    tagline: "Stories that deserve a bigger screen",
    description: "Short films, documentaries and animated features from emerging filmmakers.",
    gradient: ["#0f172a", "#475569"],
    tint: "#f2f4f8"
  },
  {
    name: "Food",
    slug: "food",
    tagline: "Flavor, community & good ingredients",
    description: "Cookbooks, small-batch pantry staples and food projects with a story.",
    gradient: ["#ef4444", "#f59e0b"],
    tint: "#fff3f0"
  },
  {
    name: "Games",
    slug: "games",
    tagline: "Playful worlds & tabletop adventures",
    description: "Board games, card games and digital experiences from independent teams.",
    gradient: ["#6366f1", "#22d3ee"],
    tint: "#f2f5ff"
  },
  {
    name: "Journalism",
    slug: "journalism",
    tagline: "Independent reporting that matters",
    description: "Newsletters, podcasts and investigations funded by the people who read them.",
    gradient: ["#0f766e", "#5eead4"],
    tint: "#effcf9"
  },
  {
    name: "Music",
    slug: "music",
    tagline: "Records, tours & new sounds",
    description: "Albums, instruments and live projects from musicians building their own path.",
    gradient: ["#8b5cf6", "#c4b5fd"],
    tint: "#f7f4ff"
  },
  {
    name: "Photography",
    slug: "photography",
    tagline: "Photobooks, prints & visual stories",
    description: "Photographers turning bodies of work into books, exhibitions and objects.",
    gradient: ["#334155", "#94a3b8"],
    tint: "#f4f6f9"
  },
  {
    name: "Publishing",
    slug: "publishing",
    tagline: "Books, zines & words worth printing",
    description: "Independent presses, authors and magazine makers bringing writing into the world.",
    gradient: ["#b45309", "#fcd34d"],
    tint: "#fff9ed"
  },
  {
    name: "Technology",
    slug: "technology",
    tagline: "Hardware & software for a better everyday",
    description: "Useful devices, tools and experiments from makers and small teams.",
    gradient: ["#0284c7", "#22d3ee"],
    tint: "#effaff"
  },
  {
    name: "Theater",
    slug: "theater",
    tagline: "Live performance, new voices",
    description: "Stage plays, musicals and puppet shows made for live rooms and live audiences.",
    gradient: ["#9f1239", "#fb7185"],
    tint: "#fff1f4"
  }
];

export const CATEGORY_NAMES = CATEGORIES.map((c) => c.name);

export function getCategory(nameOrSlug) {
  if (!nameOrSlug) return null;
  const key = String(nameOrSlug).toLowerCase();
  return CATEGORIES.find((c) => c.slug === key || c.name.toLowerCase() === key) || null;
}

export const SORT_OPTIONS = [
  { value: "ending", label: "Ending soon" },
  { value: "newest", label: "Newest first" },
  { value: "popular", label: "Most backed" },
  { value: "raised", label: "Most raised" }
];

export const STATUS_OPTIONS = [
  { value: "active", label: "Live now" },
  { value: "funded", label: "Funded" },
  { value: "failed", label: "Not funded" }
];

export const COUNTRIES = [
  "Pakistan",
  "United States",
  "United Kingdom",
  "UAE",
  "Canada"
];

export const CURRENCIES = [
  { value: "USD", label: "USD - US dollar" },
  { value: "EUR", label: "EUR - Euro" },
  { value: "GBP", label: "GBP - British pound" },
  { value: "PKR", label: "PKR - Pakistani rupee" }
];

export const PLEDGE_STATUS = {
  pledged: { label: "Pledged", tone: "brand" },
  collected: { label: "Collected", tone: "success" },
  cancelled: { label: "Cancelled", tone: "muted" }
};

export const CAMPAIGN_STATUS = {
  draft: { label: "Draft", tone: "muted" },
  active: { label: "Live", tone: "brand" },
  funded: { label: "Funded", tone: "success" },
  failed: { label: "Not funded", tone: "danger" }
};

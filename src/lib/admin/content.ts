export const sections = [
  "brand",
  "links",
  "banners",
  "announcements",
  "media",
] as const;
export type Section = (typeof sections)[number];
export type Item = {
  id: string;
  version: number;
  name: string;
  url?: string;
  platform?: string;
  image?: string;
  icon?: string;
  alt?: string;
  places?: string[];
  enabled?: boolean;
  blank?: boolean;
  order?: number;
  status?: string;
  start?: string;
  end?: string;
  priority?: number;
  bg?: string;
  color?: string;
  height?: number;
  button?: string;
  dismiss?: boolean;
  large?: boolean;
  frame?: boolean;
  customText?: boolean;
  heading1?: string;
  heading2?: string;
  description?: string;
  crop?: string;
  archived?: boolean;
  pendingDelete?: boolean;
  width?: number;
  heightPx?: number;
  bytes?: number;
  format?: string;
};
export const defaultHero = {
  heading1: "AI Study Tools to Create Quizzes",
  heading2: "Study Guides & Practice Tests",
  description: "StudySparks helps students turn PDFs and notes into AI quizzes, practice tests and study guides. Ask doubts, build resumes, and use free tools for PDF editing, image conversion, compression, passport photos, exam form resizing, QR codes, grade calculations and focus sessions.",
};
export function heroCopy(item?: Item) {
  if (!item?.customText) return defaultHero;
  return {
    heading1: item.heading1?.trim() || defaultHero.heading1,
    heading2: item.heading2?.trim() || defaultHero.heading2,
    description: item.description?.trim() || defaultHero.description,
  };
}
export type Content = Record<Section, Item[]>;
export const platforms: Record<string, [string, string[]]> = {
  YouTube: ["#ed2727", ["youtube.com", "youtu.be"]],
  Instagram: ["#dc3785", ["instagram.com"]],
  X: ["currentColor", ["x.com", "twitter.com"]],
  LinkedIn: ["#1689da", ["linkedin.com"]],
  Facebook: ["#2482ff", ["facebook.com"]],
  GitHub: ["currentColor", ["github.com"]],
  WhatsApp: ["#18ad60", ["whatsapp.com", "wa.me"]],
  Telegram: ["#209eda", ["t.me", "telegram.org"]],
  Discord: ["#6973ff", ["discord.gg", "discord.com"]],
  Custom: ["currentColor", []],
};
export function detect(url: string) {
  try {
    const h = new URL(url).hostname;
    return (
      Object.keys(platforms).find((k) =>
        platforms[k][1].some((d) => h === d || h.endsWith("." + d)),
      ) || "Custom"
    );
  } catch {
    return "Custom";
  }
}
export function active(x: Item, now = Date.now()) {
  return (
    x.status === "Published" &&
    (!x.start || Date.parse(x.start) <= now) &&
    (!x.end || Date.parse(x.end) > now)
  );
}
export function ordered(items: Item[]) {
  return [...items].sort((a, b) => (b.priority || 0) - (a.priority || 0));
}
export const defaults: Item[] = [
  "https://www.instagram.com/studysparks.cloud/",
  "https://www.youtube.com/channel/UCpygC2ZTTUE8RKpt9SuA9Ow",
  "https://x.com/Jayesho1",
  "https://www.linkedin.com/in/jayesh-malviya-b30229318/",
].map((url, order) => ({
  id: "original-" + order,
  version: 0,
  name: detect(url),
  platform: detect(url),
  places: ["Footer"],
  enabled: true,
  blank: true,
  url,
  order,
}));
export function visible(c: Content): Content {
  const links = c.links.filter((x) => x.enabled && !x.archived);
  const banners = c.banners.filter((x) => active(x)),
    announcements = c.announcements.filter((x) => active(x));
  const ids = new Set(
    [...links, ...banners, ...announcements, ...c.brand].flatMap((x) => [
      x.image,
      x.icon,
    ]),
  );
  return {
    links,
    banners,
    announcements,
    brand: c.brand,
    media: c.media
      .filter((x) => ids.has(x.id))
      .map(({ id, url }) => ({ id, url, name: "", version: 0 })),
  };
}

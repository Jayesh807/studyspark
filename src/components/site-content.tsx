"use client";
import { createContext, useContext, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  Instagram,
  Youtube,
  Linkedin,
  Facebook,
  Github,
  Link2,
} from "lucide-react";
import {
  active,
  heroCopy,
  ordered,
  defaults,
  platforms,
  type Content,
  type Item,
} from "@/lib/admin/content";
const Context = createContext<Content | null>(null);
const BannerContext = createContext<Item | undefined>(undefined);
export function useHeroCopy() {
  const banner = useContext(BannerContext);
  return { ...heroCopy(banner), banner };
}
export function SiteContent({ children }: { children: React.ReactNode }) {
  const [data, set] = useState<Content | null>(null);
  useEffect(() => {
    if (location.pathname.startsWith("/admin")) return;
    let live = true;
    async function load() {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/site-content", {
          signal: AbortSignal.timeout(5500),
        });
        if (!r.ok) throw Error();
        const c = await r.json();
        if (live) set(c);
      } catch {
        if (live) set(null);
      }
    }
    void Promise.resolve().then(load);
    const interval = setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => {
      live = false;
      clearInterval(interval);
      window.removeEventListener("focus", load);
    };
  }, []);
  return <Context.Provider value={data}>{children}</Context.Provider>;
}
export function useBrand() {
  const c = useContext(Context);
  const b = c?.brand[0];
  return { ...b, src: c?.media.find((m) => m.id === b?.image)?.url };
}
export function SiteName({ children }: { children: React.ReactNode }) {
  return useBrand().name || children;
}
const paths: Record<string, string> = {
  X: "M2 2h6l5.2 7L19 2h3l-7.4 9L22 22h-6l-6-8-6.6 8H1l7.6-9.7zM6 4l11 16h1L7 4Z",
  Telegram: "M2 11 22 3 18 21 11 16 8 19 9 14 18 7 7 13Z",
  Discord:
    "M5 5 9 4 10 6h4l1-2 4 1q4 6 4 13l-6 3-2-3H9l-2 3-6-3Q1 11 5 5M7 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  WhatsApp:
    "M2 22l1-6A10 10 0 1 1 8 21ZM7 7q-2 5 5 9 5 3 6-2l-4-2-1 2-4-4 2-1-2-3Z",
};
export function Social({ item, media }: { item: Item; media: Item[] }) {
  const p = item.platform || "Custom";
  const Icon =
    (
      {
        Instagram,
        YouTube: Youtube,
        LinkedIn: Linkedin,
        Facebook,
        GitHub: Github,
      } as Record<string, typeof Link2>
    )[p] || Link2;
  const src = media.find((x) => x.id === item.icon)?.url;
  return (
    <a
      href={item.url}
      aria-label={item.name}
      title={item.name}
      target={item.blank ? "_blank" : undefined}
      rel="noopener noreferrer"
      style={{
        color: platforms[p]?.[0],
        display: "inline-grid",
        placeItems: "center",
        width: 34,
        height: 34,
      }}
    >
      {src ? (
        <img src={src} alt="" width={22} />
      ) : paths[p] ? (
        <svg width="20" viewBox="0 0 24 24">
          <path fill="currentColor" fillRule="evenodd" d={paths[p]} />
        </svg>
      ) : (
        <Icon size={20} />
      )}
    </a>
  );
}
export function Links({ place }: { place: string }) {
  const c = useContext(Context);
  return (
    <>
      {(c?.links || defaults)
        .filter((l) => l.places?.includes(place))
        .map((l) => (
          <Social key={l.id} item={l} media={c?.media || []} />
        ))}
    </>
  );
}
export function Strip({
  item,
  media,
  children,
  preview = false,
  onDismiss,
}: {
  item: Item;
  media: Item[];
  children?: React.ReactNode;
  preview?: boolean;
  onDismiss?: () => void;
}) {
  const key = "notice-" + item.id + "-" + item.version;
  const [hidden, set] = useState(() => {
    try {
      return !preview && localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  });
  const src = media.find((x) => x.id === item.image)?.url;
  if (hidden) return children ?? null;
  const imageOnly = !!src && (!!children || (!item.name.trim() && !item.url));
  const flush = !!src && (item.large || imageOnly);
  return (
    <div
      data-site-strip=""
      style={{
        position: "relative",
        background: imageOnly ? "transparent" : item.bg,
        border: item.frame ? "2px solid " + item.bg : "none",
        color: item.color,
        minHeight: imageOnly ? 0 : item.height,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: flush ? "0 12px" : 12,
        padding: flush ? 0 : "4px 12px",
        fontSize: 14,
        flexWrap: "wrap",
        overflowWrap: "anywhere",
      }}
    >
      {children && src ? (
        <div className="homepage-banner">
          <img src={src} alt={item.alt || ""} />
          <BannerContext.Provider value={item}>
            {children}
          </BannerContext.Provider>
        </div>
      ) : (
        src && (
          <img
            src={src}
            alt={item.alt || ""}
            style={{
              height: item.large
                ? item.crop && item.crop !== "auto"
                  ? 200
                  : "auto"
                : item.height,
              width: flush ? "100%" : "auto",
              maxWidth: "100%",
              objectFit: "cover",
              objectPosition: item.crop || "center",
            }}
          />
        )
      )}
      {!children && item.name.trim() && (
        <span style={flush ? { padding: "6px 12px" } : undefined}>
          {item.name}
        </span>
      )}
      {!children && item.url && (
        <a
          style={{
            textDecoration: "underline",
            color: "inherit",
            padding: flush ? "6px 12px" : undefined,
          }}
          href={preview ? undefined : item.url}
        >
          {item.button || "Learn more"}
        </a>
      )}
      {item.dismiss && (
        <button
          type="button"
          aria-label="Dismiss"
          style={
            imageOnly
              ? {
                  position: "absolute",
                  zIndex: 2,
                  right: 8,
                  top: 8,
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "#0009",
                  color: "#fff",
                }
              : undefined
          }
          onClick={() => {
            if (!preview) {
              set(true);
              onDismiss?.();
              try {
                localStorage.setItem(key, "1");
              } catch {
                /* Memory only */
              }
            }
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}
function ImageSlides({
  items,
  media,
  children,
}: {
  items: Item[];
  media: Item[];
  children?: React.ReactNode;
}) {
  const [hidden, hide] = useState<string[]>(() =>
    items.flatMap((x) => {
      try {
        return localStorage.getItem("notice-" + x.id + "-" + x.version) === "1"
          ? [x.id]
          : [];
      } catch {
        return [];
      }
    }),
  );
  const slides = items.filter((x) => !hidden.includes(x.id));
  const [ref, api] = useEmblaCarousel({
    loop: true,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const [index, select] = useState(0);
  const [paused, pause] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [hover, setHover] = useState(false);
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    if (!api) return;
    const sync = () => select(api.selectedScrollSnap());
    const start = () => setDrag(true),
      end = () => setDrag(false);
    api
      .on("select", sync)
      .on("reInit", sync)
      .on("pointerDown", start)
      .on("pointerUp", end);
    return () => {
      api
        .off("select", sync)
        .off("reInit", sync)
        .off("pointerDown", start)
        .off("pointerUp", end);
    };
  }, [api]);
  useEffect(() => {
    if (!api || paused || hover || drag || slides.length < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden) api.scrollNext();
    }, 2000);
    return () => clearInterval(timer);
  }, [api, paused, hover, drag, index, slides.length]);
  const slide = (x: Item) => (
    <Strip
      key={x.id}
      item={x}
      media={media}
      onDismiss={() => hide((ids) => [...ids, x.id])}
    >
      {children}
    </Strip>
  );
  if (!slides.length) return children ?? null;
  if (slides.length === 1) return slide(slides[0]);
  return (
    <div
      className="ss-slides"
      role="region"
      aria-label="Featured banners"
      aria-roledescription="carousel"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={(e) => {
        if (e.target.matches(":focus-visible")) pause(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") api?.scrollPrev();
        if (e.key === "ArrowRight") api?.scrollNext();
      }}
    >
      <div ref={ref} style={{ overflow: "hidden" }}>
        <div style={{ display: "flex", touchAction: "pan-y pinch-zoom" }}>
          {slides.map((x, i) => (
            <div
              key={x.id}
              inert={i !== index}
              style={{ flex: "0 0 100%", minWidth: 0 }}
            >
              {slide(x)}
            </div>
          ))}
        </div>
      </div>
      <button
        className="ss-prev"
        aria-label="Previous banner"
        onClick={() => api?.scrollPrev()}
      >
        <ChevronLeft size={19} />
      </button>
      <button
        className="ss-next"
        aria-label="Next banner"
        onClick={() => api?.scrollNext()}
      >
        <ChevronRight size={19} />
      </button>
      <div className="ss-dots">
        {slides.map((x, i) => (
          <button
            key={x.id}
            aria-label={"Show banner " + (i + 1)}
            aria-pressed={index === i}
            onClick={() => api?.scrollTo(i)}
          >
            <span />
          </button>
        ))}
        <button
          aria-label={paused ? "Play banners" : "Pause banners"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play size={13} /> : <Pause size={13} />}
        </button>
      </div>
    </div>
  );
}
export function Placement({
  place,
  showBanners = true,
  children,
}: {
  place: "Homepage" | "Dashboard";
  showBanners?: boolean;
  children?: React.ReactNode;
}) {
  const c = useContext(Context);
  const items = c
    ? ordered(
        [...(showBanners ? c.banners : []), ...c.announcements].filter(
          (x) => x.places?.includes(place) && active(x),
        ),
      )
    : [];
  const images = items.filter(
    (x) =>
      c?.banners.includes(x) && c.media.some((m) => m.id === x.image && m.url),
  );
  const slides = images.length > 1 ? images : images.filter((x) => x.large);
  const other = items.filter((x) => !slides.includes(x));
  const banner = other.find((x) => c?.banners.includes(x)) || other[0];
  const linkPlace = place === "Homepage" ? "Header" : place;
  const hasLinks = c?.links.some((link) => link.places?.includes(linkPlace));
  return (
    <div className={place === "Homepage" ? "homepage-placement" : "contents"}>
      {hasLinks && (
        <div style={{ textAlign: "center" }}>
          <Links place={linkPlace} />
        </div>
      )}
      {banner && (
        <Strip
          key={banner.id + banner.version}
          item={banner}
          media={c!.media}
        />
      )}
      {slides.length ? (
        <ImageSlides
          key={slides.map((x) => x.id + ":" + x.version).join(",")}
          items={slides.map((x) => ({ ...x, large: true }))}
          media={c!.media}
        >
          {children}
        </ImageSlides>
      ) : (
        children
      )}
    </div>
  );
}

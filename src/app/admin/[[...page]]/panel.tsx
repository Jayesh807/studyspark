"use client";
import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  ImageIcon,
  Link2,
  PanelTop,
  Megaphone,
  Images,
  History,
  ExternalLink,
  LogOut,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import {
  active,
  detect,
  platforms,
  sections,
  type Item,
  type Content,
  type Section,
} from "@/lib/admin/content";
import { Strip, Social } from "@/components/site-content";
import { defaultHero } from "@/lib/admin/content";
import { Hero } from "@/components/landing/hero";
import { LazyMotion, domAnimation } from "framer-motion";
import "./style.css";
const nav = {
  overview: ["Overview", LayoutDashboard],
  brand: ["Brand settings", ImageIcon],
  links: ["Social links", Link2],
  banners: ["Banners", PanelTop],
  announcements: ["Announcements", Megaphone],
  media: ["Media library", Images],
  activity: ["Activity log", History],
} as const;
type Log = {
  id: string;
  actor: string;
  action: string;
  entityId: string;
  createdAt: string;
  changedFields: string[];
};
type ResponseData = { content: Content; logs: Log[] };
type Login = { clientId: string; nonce: string };
type Google = {
  accounts: {
    id: {
      initialize: (options: object) => void;
      renderButton: (node: HTMLElement, options: object) => void;
    };
  };
};
function fresh(k: Section): Item {
  const id = "",
    version = 0;
  if (k === "brand") return { id, version, name: "Study Sparks", alt: "" };
  if (k === "links")
    return {
      id,
      version,
      name: "",
      places: ["Footer"],
      blank: true,
      enabled: true,
      order: 100,
      platform: "Custom",
    };
  return {
    id,
    version,
    name: "",
    status: "Draft",
    places: ["Homepage"],
    height: 40,
    bg: "#30265e",
    color: "#ffffff",
    priority: 0,
    dismiss: true,
  };
}
function local(value?: string) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function date(value: string) {
  return new Date(value).toLocaleString();
}
function SignIn({
  login,
  submit,
}: {
  login: Login;
  submit: (x: object) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => {
      if (!ref.current) return;
      const api = (window as Window & { google?: Google }).google?.accounts.id;
      api?.initialize({
        client_id: login.clientId,
        nonce: login.nonce,
        callback: ({ credential }: { credential: string }) =>
          submit({ credential }),
      });
      api?.renderButton(ref.current, { theme: "outline", size: "large" });
    };
    document.head.appendChild(script);
    return () => script.remove();
  }, [login]);
  return (
    <section className="adLogin">
      <img src="/studysparks-orbit.png" width="54" alt="" />
      <h1>StudySparks Admin</h1>
      <p>Sign in with the owner’s Google account.</p>
      <div ref={ref} />
      <a href="/">Return to website</a>
    </section>
  );
}
export default function Panel() {
  const page = (usePathname().split("/")[2] || "overview") as keyof typeof nav;
  return (
    <Workspace key={page} page={Object.hasOwn(nav, page) ? page : "overview"} />
  );
}
function Workspace({ page }: { page: keyof typeof nav }) {
  const k = page as Section;
  const [result, setResult] = useState<ResponseData>(),
    [login, setLogin] = useState<Login>(),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [draft, edit] = useState<Item>(),
    [query, search] = useState(""),
    [notice, tell] = useState(""),
    [last, stamp] = useState(0);
  const [pending, choose] = useState<{ file: File; src: string }>();
  useEffect(
    () => () => {
      if (pending) URL.revokeObjectURL(pending.src);
    },
    [pending],
  );
  const drag = useRef(0),
    seq = useRef(0);
  async function refresh() {
    const id = ++seq.current;
    try {
      const r = await fetch("/api/admin", { cache: "no-store" });
      const data = await r.json();
      if (id !== seq.current) return;
      if (r.status === 401) {
        setLogin(data);
        setResult(undefined);
        return;
      }
      if (!r.ok) throw Error(data.error);
      setLogin(undefined);
      setResult(data);
      stamp(Date.now());
      fail("");
    } catch {
      fail("Unable to refresh admin data. Check the admin connection.");
    }
  }
  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!result) return;
    const tick = () => {
      if (!document.hidden && !busy) refresh();
    };
    const interval = setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", tick);
    };
  }, [result, busy]);
  useEffect(() => {
    if (!draft) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft]);
  async function post(body: object) {
    if (busy) return;
    setBusy(true);
    fail("");
    tell("");
    try {
      const file = body instanceof FormData;
      const r = await fetch("/api/admin", {
        method: "POST",
        headers: {
          "x-admin": "1",
          ...(!file ? { "Content-Type": "application/json" } : {}),
        },
        body: file ? body : JSON.stringify(body),
      });
      if (!r.ok) {
        if (r.status === 401) await refresh();
        throw Error((await r.json()).error);
      }
      const response = await r.json();
      edit(undefined);
      await refresh();
      if (file) choose(undefined);
      if (response.pending) {
        tell(
          "Some files could not be removed from Cloudinary. Open Media Library and select Retry delete.",
        );
      } else {
        tell(
          "action" in body && body.action === "reset"
            ? "Admin defaults restored. Activity cleared."
            : "Changes saved",
        );
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  const warning = error && (
    <div role="alert">
      {error} <button onClick={refresh}>Retry</button>
    </div>
  );
  if (!result)
    return (
      <div className="ssAdmin">
        {warning}
        {login ? (
          <SignIn login={login} submit={post} />
        ) : (
          !error && <div className="adSkeleton">Loading workspace…</div>
        )}
      </div>
    );
  const { content: c, logs } = result;
  const list = c[k] || [];
  const links = k === "links",
    brand = k === "brand",
    media = k === "media",
    banner = k === "banners";
  const data = draft || (brand ? c.brand[0] || fresh(k) : undefined);
  const change = (patch: Partial<Item>) => edit({ ...data!, ...patch });
  const save = (...items: Item[]) => post({ section: k, items });
  function move(from: number, to: number) {
    const a = list.slice();
    a.splice(to, 0, ...a.splice(from, 1));
    save(...a.map((x, order) => ({ ...x, order })));
  }
  const counts = [
    [
      "Social links",
      c.links.filter((x) => !x.archived).length +
        " · " +
        c.links.filter((x) => x.enabled && !x.archived).length +
        " active",
    ],
    ["Active banners", c.banners.filter((x) => active(x)).length],
    [
      "Scheduled",
      c.banners.filter(
        (x) =>
          x.status === "Published" && Date.parse(x.start || "") > Date.now(),
      ).length,
    ],
    ["Announcements", c.announcements.filter((x) => active(x)).length],
    ["Media assets", c.media.filter((x) => !x.archived).length],
    ["Last updated", logs[0] ? date(logs[0].createdAt) : "No changes"],
  ];
  const picker = (field: "image" | "icon", label: string) => (
    <label>
      {label}
      <select
        value={data?.[field] || ""}
        onChange={(e) => change({ [field]: e.target.value })}
      >
        <option value="">Default</option>
        {c.media
          .filter((x) => !x.archived)
          .map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
      </select>
    </label>
  );
  const field = (
    key: keyof Item,
    title: string,
    required = false,
    type = "text",
  ) => (
    <label>
      {title}
      <input
        type={type}
        required={required}
        value={String(data?.[key] ?? "")}
        onChange={(e) =>
          change({
            [key]: type === "number" ? Number(e.target.value) : e.target.value,
          })
        }
      />
    </label>
  );
  const check = (key: keyof Item, title: string) => (
    <label>
      <input
        type="checkbox"
        checked={!!data?.[key]}
        onChange={(e) => change({ [key]: e.target.checked })}
      />{" "}
      {title}
    </label>
  );
  const upload = (
    <label>
      Upload an image · PNG, JPEG or WebP up to 5 MB
      <input
        type="file"
        disabled={busy}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            if (
              f.size > 5242880 ||
              !["image/png", "image/jpeg", "image/webp"].includes(f.type)
            ) {
              fail("Choose a PNG, JPEG or WebP up to 5 MB.");
              choose(undefined);
            } else {
              fail("");
              choose({ file: f, src: URL.createObjectURL(f) });
            }
          }
          e.target.value = "";
        }}
      />
    </label>
  );
  return (
    <div className="ssAdmin">
      <aside>
        <strong>StudySparks</strong>
        <small>Administration</small>
        <nav>
          {Object.entries(nav).map(([key, [name, Icon]]) => (
            <Link
              key={key}
              aria-current={page === key ? "page" : undefined}
              onClick={(e) => {
                if (draft && !confirm("Discard your unsaved changes?"))
                  e.preventDefault();
              }}
              href={"/admin" + (key === "overview" ? "" : "/" + key)}
            >
              <Icon size={17} />
              {name}
            </Link>
          ))}
        </nav>
        <a href="/" target="_blank" rel="noopener">
          View website <ExternalLink size={15} />
        </a>
        <button disabled={busy} onClick={() => post({ logout: true })}>
          <LogOut size={15} /> Sign out
        </button>
      </aside>
      <main>
        <header>
          <h1>{nav[page][0]}</h1>
          <small>Refreshed {new Date(last).toLocaleTimeString()}</small>
        </header>
        {warning}
        <div role="status">{busy ? "Saving…" : notice}</div>
        {page === "overview" && (
          <>
            <div className="adGrid">
              {counts.map(([label, value]) => (
                <article key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </article>
              ))}
            </div>
            <header>
              <Link href="/admin/links">Add link</Link>
              <Link href="/admin/banners">New banner</Link>
              <Link href="/admin/media">Upload image</Link>
            </header>
            <details>
              <summary style={{ cursor: "pointer" }}>Reset Data</summary>
              <section>
                <h2>Restore original site settings</h2>
                <p>
                  Restore the original name, logo, favicon and four social
                  links. Remove all custom links, banners, announcements, admin
                  media files from Cloudinary and activity history. Student
                  accounts, payments and access stay unchanged.
                </p>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => {
                    const confirmation = window.prompt(
                      "Reset all admin changes? This permanently removes " +
                        c.banners.length +
                        " banners, " +
                        c.announcements.length +
                        " announcements, " +
                        c.media.length +
                        " Cloudinary files and all activity logs. Branding and links will return to defaults. This cannot be undone. Type RESET to continue.",
                    );
                    if (confirmation === "RESET")
                      post({
                        action: "reset",
                        confirm: confirmation,
                        revision: logs[0]?.id ?? "",
                      });
                  }}
                >
                  Reset Data
                </button>
              </section>
            </details>
            <h2>Recent activity</h2>
          </>
        )}
        {(page === "overview" || page === "activity") && (
          <section>
            {!logs.length && "No changes yet."}
            {logs.slice(0, page === "overview" ? 5 : 100).map((l) => (
              <article key={l.id}>
                <strong>{l.action}</strong>
                <p>
                  {l.actor} · {date(l.createdAt)}
                </p>
                <small>
                  {l.entityId} · {l.changedFields.join(", ")}
                </small>
              </article>
            ))}
          </section>
        )}
        {media && (
          <section>
            {upload}
            {pending && (
              <>
                <img
                  src={pending.src}
                  alt="Upload preview"
                  style={{ maxHeight: 180 }}
                />
                <header>
                  {pending.file.name}
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                      const body = new FormData();
                      body.set("file", pending.file);
                      post(body);
                    }}
                  >
                    Upload
                  </button>
                  <button disabled={busy} onClick={() => choose(undefined)}>
                    Cancel
                  </button>
                </header>
              </>
            )}
            <input
              type="search"
              placeholder="Search images"
              aria-label="Search images"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </section>
        )}
        {data && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(data);
            }}
          >
            <section>
              <h2>{brand ? "Identity" : data.id ? "Edit item" : "New item"}</h2>
              {links && (
                <>
                  <label>
                    Platform URL
                    <input
                      type="url"
                      required
                      value={data.url || ""}
                      onChange={(e) => {
                        const url = e.target.value,
                          platform = detect(url);
                        change({
                          url,
                          platform,
                          name:
                            !data.name || data.name === data.platform
                              ? platform
                              : data.name,
                        });
                      }}
                    />
                  </label>
                  <label>
                    Platform
                    <select
                      value={data.platform}
                      onChange={(e) => change({ platform: e.target.value })}
                    >
                      {Object.keys(platforms).map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  {picker("icon", "Custom icon")}
                </>
              )}
              {field(
                "name",
                brand
                  ? "Website name"
                  : links
                    ? "Display name"
                    : banner && data.image
                      ? "Message (optional)"
                      : "Message",
                !banner || !data.image,
              )}
              {brand ? (
                <>
                  {picker("image", "Logo")}
                  {picker("icon", "Favicon · square PNG")}
                  {field("alt", "Logo description")}
                  <button
                    type="button"
                    onClick={() =>
                      edit({ ...fresh(k), version: data.version, id: data.id })
                    }
                  >
                    Restore original
                  </button>
                </>
              ) : (
                <>
                  <header>
                    {(links
                      ? ["Footer", "Header", "Dashboard"]
                      : ["Homepage", "Dashboard"]
                    ).map((p) => (
                      <label key={p}>
                        <input
                          type="checkbox"
                          checked={data.places?.includes(p) || false}
                          onChange={(e) =>
                            change({
                              places: e.target.checked
                                ? [...(data.places || []), p]
                                : data.places?.filter((x) => x !== p),
                            })
                          }
                        />{" "}
                        {p}
                      </label>
                    ))}
                  </header>
                  {links ? (
                    <header>
                      {check("enabled", "Active")}
                      {check("blank", "Open in new tab")}
                    </header>
                  ) : (
                    <>
                      {banner && (
                        <>
                          {picker("image", "Banner image")}
                          {check("frame", "Show banner border")}
                          {field("alt", "Image description", !!data.image)}
                          {check("large", "Large image on selected pages")}
                          {data.image && data.places?.includes("Homepage") && (
                            <>
                              <label>
                                Homepage text
                                <select
                                  value={data.customText ? "custom" : "default"}
                                  onChange={(e) =>
                                    change({
                                      customText: e.target.value === "custom",
                                    })
                                  }
                                >
                                  <option value="default">
                                    Use Default Text
                                  </option>
                                  <option value="custom">
                                    Use Custom Text
                                  </option>
                                </select>
                              </label>
                              {data.customText && (
                                <>
                                  <small>
                                    Empty fields use the original text. The
                                    first two words keep the gradient.
                                  </small>
                                  {(["heading1", "heading2"] as const).map(
                                    (key, i) => (
                                      <label key={key}>
                                        Heading line {i + 1}
                                        <input
                                          maxLength={80}
                                          value={data[key] ?? ""}
                                          placeholder={defaultHero[key]}
                                          onChange={(e) =>
                                            change({ [key]: e.target.value })
                                          }
                                        />
                                      </label>
                                    ),
                                  )}
                                  <label>
                                    Description
                                    <textarea
                                      rows={6}
                                      maxLength={600}
                                      value={data.description ?? ""}
                                      placeholder={defaultHero.description}
                                      onChange={(e) =>
                                        change({ description: e.target.value })
                                      }
                                    />
                                  </label>
                                </>
                              )}
                            </>
                          )}
                          {data.large && (
                            <label>
                              Image crop
                              <select
                                value={data.crop || "auto"}
                                onChange={(e) =>
                                  change({ crop: e.target.value })
                                }
                              >
                                <option value="auto">Full image</option>
                                <option value="top">Top</option>
                                <option value="center">Center</option>
                                <option value="bottom">Bottom</option>
                              </select>
                            </label>
                          )}
                        </>
                      )}
                      {field("url", "Destination URL", false, "url")}
                      {field("button", "Button label")}
                      <header>
                        {field("bg", "Background", false, "color")}
                        {field("color", "Text", false, "color")}
                        <label>
                          Height
                          <select
                            value={data.height}
                            onChange={(e) =>
                              change({ height: +e.target.value })
                            }
                          >
                            {[32, 40, 48].map((n) => (
                              <option key={n}>{n}</option>
                            ))}
                          </select>
                        </label>
                        {check("dismiss", "Dismissible")}
                      </header>
                      <small>
                        {Intl.DateTimeFormat().resolvedOptions().timeZone}
                      </small>
                      {(["start", "end"] as const).map((key) => (
                        <label key={key}>
                          {key === "start" ? "Starts" : "Ends"}
                          <input
                            type="datetime-local"
                            value={local(data[key])}
                            onChange={(e) =>
                              change({
                                [key]: e.target.value
                                  ? new Date(e.target.value).toISOString()
                                  : "",
                              })
                            }
                          />
                        </label>
                      ))}
                      {field("priority", "Priority (0–999)", true, "number")}
                      <label>
                        Status
                        <select
                          value={data.status}
                          onChange={(e) => change({ status: e.target.value })}
                        >
                          {["Draft", "Published", "Paused", "Archived"].map(
                            (p) => (
                              <option key={p}>{p}</option>
                            ),
                          )}
                        </select>
                      </label>
                      {list.some(
                        (x) =>
                          x.id !== data.id &&
                          x.status === "Published" &&
                          x.places?.some((p) => data.places?.includes(p)) &&
                          (x.end || "z") > (data.start || "") &&
                          (data.end || "z") > (x.start || ""),
                      ) && (
                        <p>
                          {banner && data.image
                            ? "Overlapping image banners slide every 2 seconds, highest priority first."
                            : "Schedules overlap. The higher priority wins."}
                        </p>
                      )}
                    </>
                  )}
                </>
              )}
              <header>
                <button className="primary" disabled={busy}>
                  {data.status === "Published"
                    ? "Save and publish"
                    : "Save changes"}
                </button>
                <button type="button" onClick={() => edit(undefined)}>
                  Cancel
                </button>
              </header>
            </section>
            <section>
              <h2>Live preview</h2>
              {brand ? (
                <header>
                  <img
                    width="52"
                    src={
                      c.media.find((m) => m.id === data.image)?.url ||
                      "/studysparks-orbit.png"
                    }
                    alt={data.alt}
                  />
                  {data.name}
                  <img
                    width="22"
                    src={
                      c.media.find((m) => m.id === data.icon)?.url ||
                      "/favicon.ico"
                    }
                    alt="Favicon"
                  />
                </header>
              ) : links ? (
                <div>
                  <Social item={data} media={c.media} />
                  {data.name}
                </div>
              ) : (
                ["Desktop", "Mobile"].map((p) => (
                  <div
                    key={p}
                    style={{ maxWidth: p === "Mobile" ? 320 : "100%" }}
                  >
                    <small>{p}</small>
                    <Strip preview item={data} media={c.media}>
                      {banner &&
                        data.image &&
                        data.places?.includes("Homepage") && (
                          <LazyMotion features={domAnimation}>
                            <Hero />
                          </LazyMotion>
                        )}
                    </Strip>
                  </div>
                ))
              )}
              <Link href="/admin/media" target="_blank">
                Open media library ↗
              </Link>
            </section>
          </form>
        )}
        {sections.includes(k) && !brand && !data && (
          <>
            {!media && (
              <button className="primary" onClick={() => edit(fresh(k))}>
                + Add {links ? "link" : banner ? "banner" : "announcement"}
              </button>
            )}
            <div className={media ? "adGrid" : ""}>
              {!list.length && <section>No items yet.</section>}
              {list.map((x, i) => {
                if (!x.name.toLowerCase().includes(query.toLowerCase()))
                  return null;
                const used = media
                  ? sections.flatMap((s) =>
                      c[s]
                        .filter((v) => v.image === x.id || v.icon === x.id)
                        .map((v) => v.name || v.alt || "Image banner"),
                    )
                  : [];
                return (
                  <article
                    key={x.id}
                    draggable={links}
                    onDragStart={() => (drag.current = i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => links && move(drag.current, i)}
                  >
                    {media && (
                      <img
                        src={x.url}
                        alt={x.name}
                        style={{ height: 110, objectFit: "contain" }}
                      />
                    )}
                    <header>
                      {links && <Social item={x} media={c.media} />}
                      <strong>{x.name || x.alt || "Image banner"}</strong>
                      <small>
                        {x.archived
                          ? "Archived"
                          : links
                            ? x.enabled
                              ? "Active"
                              : "Disabled"
                            : media
                              ? x.width + " × " + x.heightPx
                              : x.status}
                      </small>
                    </header>
                    <p>
                      {media
                        ? "Used in: " + (used.join(", ") || "None")
                        : x.places?.join(" · ")}{" "}
                      {links && x.url}
                    </p>
                    <header>
                      {links && (
                        <>
                          <button
                            aria-label="Move up"
                            disabled={!i || busy}
                            onClick={() => move(i, i - 1)}
                          >
                            <ChevronUp size={16} />
                          </button>
                          <button
                            aria-label="Move down"
                            disabled={busy || i === list.length - 1}
                            onClick={() => move(i, i + 1)}
                          >
                            <ChevronDown size={16} />
                          </button>
                        </>
                      )}
                      {media ? (
                        <button
                          onClick={() =>
                            navigator.clipboard
                              .writeText(x.url!)
                              .then(() => tell("URL copied"))
                          }
                        >
                          Copy URL
                        </button>
                      ) : (
                        <button onClick={() => edit(x)}>Edit</button>
                      )}
                      {(media || links) && !x.pendingDelete && (
                        <button
                          disabled={busy || !!used.length}
                          onClick={() => save({ ...x, archived: !x.archived })}
                        >
                          {x.archived ? "Restore" : "Archive"}
                        </button>
                      )}
                      {(media || banner) && (
                        <button
                          className="danger"
                          disabled={busy || !!used.length}
                          title={
                            used.length
                              ? "Remove this image from all placements first"
                              : undefined
                          }
                          onClick={() => {
                            const target = x.name || x.alt || "Image banner";
                            const message = media
                              ? "Permanently delete “" +
                                target +
                                "” from Media Library and Cloudinary? This cannot be undone."
                              : "Delete banner “" +
                                target +
                                "” from all pages? Its image will stay in Media Library.";
                            if (window.confirm(message))
                              post({
                                action: "delete",
                                section: k,
                                id: x.id,
                                version: x.version,
                                confirm: true,
                              });
                          }}
                        >
                          {x.pendingDelete ? "Retry delete" : "Delete"}
                        </button>
                      )}
                    </header>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

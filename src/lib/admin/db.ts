import { PrismaClient, Prisma } from "@/generated/admin";
import {
  defaults,
  sections,
  type Section,
  type Content,
  type Item,
} from "./content";
import { z } from "zod";
import { randomUUID } from "node:crypto";
let client: PrismaClient | undefined;
export function db() {
  const url = new URL(process.env.ADMIN_DATABASE_URL || "");
  if (
    !/^ep-divine-frog-bomx178a(-pooler)?\.c-11\.us-east-2\.aws\.neon\.tech$/.test(
      url.hostname,
    ) ||
    url.pathname != "/neondb" ||
    url.searchParams.has("host") ||
    url.searchParams.has("options")
  )
    throw Error("Invalid admin target");
  if (!client) {
    url.searchParams.set("connect_timeout", "4");
    url.searchParams.set("connection_limit", "3");
    client = new PrismaClient({ datasourceUrl: url.href });
  }
  return client;
}
export class Invalid extends Error {}
type Tx = Prisma.TransactionClient;
function model(t: Tx, k: Section) {
  return {
    links: t.socialLink,
    brand: t.siteSettings,
    media: t.mediaAsset,
    banners: t.banner,
    announcements: t.announcement,
  }[k] as Tx["banner"];
}
export async function read(t: Tx = db()) {
  const c = {} as Content;
  await Promise.all(
    sections.map(async (k) => {
      c[k] = (
        await model(t, k).findMany({ orderBy: { updatedAt: "desc" } })
      ).map(
        (r) =>
          ({ ...(r.data as object), id: r.id, version: r.version }) as Item,
      );
    }),
  );
  if (!c.links.length) c.links = defaults;
  c.links.sort((a, b) => (a.order || 0) - (b.order || 0));
  return c;
}
const label = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(/^[^<>]+$/);
const url = z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(2048)]);
const asset = z.string().max(180).optional();
const places = z.array(z.enum(["Homepage", "Dashboard"])).min(1);
const date = z.union([z.literal(""), z.iso.datetime()]).optional();
const color = z.string().regex(/^#[a-f\d]{6}$/i);
const message = z.object({
  name: label,
  image: asset,
  alt: z.string().max(160).optional(),
  places,
  status: z.enum(["Published", "Draft", "Paused", "Archived"]),
  start: date,
  end: date,
  priority: z.number().int().min(0).max(999),
  bg: color,
  color,
  height: z.union([z.literal(32), z.literal(40), z.literal(48)]),
  url: url.optional(),
  button: z.string().max(40).optional(),
  dismiss: z.boolean(),
  large: z.boolean().optional(),
  crop: z.enum(["auto", "top", "center", "bottom"]).optional(),
});
const schemas = {
  brand: z.object({
    name: label,
    alt: z.string().max(100),
    image: asset,
    icon: asset,
  }),
  links: z.object({
    name: label,
    url: z.url({ protocol: /^https$/ }).max(2048),
    platform: label,
    icon: asset,
    places: z.array(z.enum(["Header", "Footer", "Dashboard"])).min(1),
    enabled: z.boolean(),
    blank: z.boolean(),
    order: z.number().int(),
    archived: z.boolean().optional(),
  }),
  banners: message
    .extend({
      name: z
        .string()
        .trim()
        .max(180)
        .regex(/^[^<>]*$/)
        .default(""),
      frame: z.boolean().optional(),
      customText: z.boolean().optional(),
      heading1: z.string().trim().max(80).optional(),
      heading2: z.string().trim().max(80).optional(),
      description: z.string().trim().max(600).optional(),
    })
    .refine((banner) => !!(banner.image || banner.name), { path: ["name"] }),
  announcements: message,
  media: z.object({ name: label, archived: z.boolean().optional() }),
};
export async function save(
  k: Section,
  input: Item[],
  actor: string,
  upload?: Item,
) {
  return db().$transaction(
    async (t) => {
      const c = await read(t);
      if (k === "links" && c.links[0]?.version === 0)
        for (const { id, version, ...data } of defaults)
          await t.socialLink.create({ data: { id, data } });
      for (const raw of input) {
        const id =
          upload?.id || (k === "brand" ? "site" : raw.id || randomUUID());
        const old = c[k].find((x) => x.id === id);
        if (
          (old?.version || 0) !== raw.version ||
          (!old && raw.id && !upload && k !== "brand")
        )
          throw new Invalid("Content changed. Refresh before saving.");
        let data: Item = { ...schemas[k].parse(raw), id, version: raw.version };
        if (data.start && data.end && data.start >= data.end)
          throw new Invalid("End must follow start.");
        if (data.image && k !== "brand" && !data.alt?.trim())
          throw new Invalid("Include image alt text.");
        if (k === "media") {
          if (old?.pendingDelete) throw new Invalid("Finish deleting this image first.");
          if (!upload && !old) throw new Invalid("Upload required.");
          data = upload || { ...old!, archived: !!data.archived };
          if (
            data.archived &&
            sections.some((s) =>
              c[s].some((x) => x.icon === id || x.image === id),
            )
          )
            throw new Invalid("Remove all references first.");
        }
        for (const ref of [data.icon, data.image])
          if (ref) {
            const file = c.media.find((x) => x.id === ref && !x.archived);
            if (!file) throw new Invalid("Select an available asset.");
            if (
              k === "brand" &&
              ref === data.icon &&
              (file.width !== file.heightPx || file.format !== "png")
            )
              throw new Invalid("Choose a square PNG favicon.");
          }
        const fields = Object.keys(data).filter(
          (f) =>
            JSON.stringify(old?.[f as keyof Item]) !==
            JSON.stringify(data[f as keyof Item]),
        );
        const table = model(t, k);
        if (old)
          await table.update({
            where: { id, version: old.version || 1 },
            data: { data, version: { increment: 1 } },
          });
        else await table.create({ data: { id, data } });
        await t.adminActivityLog.create({
          data: {
            actor,
            entityId: id,
            action: (old ? "Updated " : "Created ") + k,
            changedFields: fields,
          },
        });
      }
    },
    { isolationLevel: "Serializable", timeout: 15000 },
  );
}

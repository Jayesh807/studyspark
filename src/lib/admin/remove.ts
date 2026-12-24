import { createHash } from "node:crypto";
import { z } from "zod";
import { db, Invalid, read } from "./db";
import { defaults, sections, type Item } from "./content";

const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("delete"),
    section: z.enum(["media", "banners"]),
    id: z.string().min(1),
    version: z.number().int().positive(),
    confirm: z.literal(true),
  }),
  z.object({
    action: z.literal("reset"),
    confirm: z.literal("RESET"),
    revision: z.string(),
  }),
]);

// Only destroy assets created by the admin uploader. Never accept a URL or
// Cloudinary public ID from the request.
async function destroy(file: Item) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !secret || !/^[a-f0-9]{64}$/.test(file.id))
    return false;
  const public_id = "studysparks/admin/" + file.id;
  const url = new URL(file.url || "");
  if (
    url.hostname !== "res.cloudinary.com" ||
    !url.pathname.startsWith("/" + cloud + "/image/upload/") ||
    !url.pathname.includes("/" + public_id + ".")
  )
    return false;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHash("sha256")
    .update(
      "invalidate=true&public_id=" +
        public_id +
        "&timestamp=" +
        timestamp +
        secret,
    )
    .digest("hex");
  const response = await fetch(
    "https://api.cloudinary.com/v1_1/" +
      encodeURIComponent(cloud) +
      "/image/destroy",
    {
      method: "POST",
      body: new URLSearchParams({
        public_id,
        timestamp,
        signature,
        invalidate: "true",
        api_key: apiKey,
      }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!response.ok) return false;
  const { result } = await response.json();
  return result === "ok" || result === "not found";
}

export async function removeAdminContent(body: unknown, actor: string) {
  const input = command.parse(body);
  const admin = db();
  const files = await admin.$transaction(
    async (t) => {
      const c = await read(t);
      let targets: Item[];
      if (input.action === "reset") {
        const latest = await t.adminActivityLog.findFirst({
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        });
        if ((latest?.id ?? "") !== input.revision)
          throw new Invalid(
            "Admin data changed. Refresh and review before resetting.",
          );
        await t.banner.deleteMany();
        await t.announcement.deleteMany();
        await t.socialLink.deleteMany({
          where: { id: { notIn: defaults.map((x) => x.id) } },
        });
        for (const { id, version: _version, ...data } of defaults) {
          await t.socialLink.upsert({
            where: { id },
            create: { id, data },
            update: { data, version: { increment: 1 } },
          });
        }
        const data = { name: "Study Sparks", alt: "" };
        await t.siteSettings.upsert({
          where: { id: "site" },
          create: { id: "site", data },
          update: { data, version: { increment: 1 } },
        });
        await t.adminActivityLog.deleteMany();
        targets = c.media;
      } else {
        const item = c[input.section].find(
          (x) => x.id === input.id && x.version === input.version,
        );
        if (!item)
          throw new Invalid("This item changed. Refresh before deleting.");
        if (
          input.section === "media" &&
          sections.some((k) =>
            c[k].some((x) => x.image === item.id || x.icon === item.id),
          )
        )
          throw new Invalid("Remove this image from all placements first.");
        targets = input.section === "media" ? [item] : [];
        if (input.section === "banners")
          await t.banner.delete({
            where: { id: item.id, version: item.version },
          });
        await t.adminActivityLog.create({
          data: {
            actor,
            action: targets.length
              ? "Requested media deletion"
              : "Deleted banner",
            entityId: item.id,
            changedFields: [],
          },
        });
      }
      // Keep retryable records until Cloudinary confirms removal.
      for (const file of targets) {
        await t.mediaAsset.update({
          where: { id: file.id, version: file.version },
          data: {
            version: { increment: 1 },
            data: { ...file, archived: true, pendingDelete: true },
          },
        });
      }
      return targets;
    },
    { isolationLevel: "Serializable", timeout: 20000 },
  );
  let pending = files.length;
  for (let i = 0; i < files.length; i += 4) {
    await Promise.allSettled(
      files.slice(i, i + 4).map(async (file) => {
        if (await destroy(file)) {
          await admin.mediaAsset.delete({
            where: { id: file.id, version: file.version + 1 },
          });
          pending--;
        }
      }),
    );
  }
  return { ok: true, pending };
}

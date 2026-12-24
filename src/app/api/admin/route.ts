import { NextRequest, NextResponse } from "next/server";
import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { db, Invalid, read, save } from "@/lib/admin/db";
import { removeAdminContent } from "@/lib/admin/remove";
import { sections, type Item } from "@/lib/admin/content";
import { z } from "zod";
import sharp from "sharp";
const cookie = "ss_admin";
const options = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
};
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const random = () => randomBytes(32).toString("hex");
const json = (value: unknown, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const email = () => process.env.ADMIN_EMAIL?.trim().toLowerCase();
async function session(req: NextRequest) {
  const token = req.cookies.get(cookie)?.value;
  if (!token || !email()) return;
  const s = await db().adminSession.findUnique({
    where: { tokenHash: hash(token) },
  });
  if (s && s.expiresAt > new Date() && s.verifiedEmail === email()) return s;
}
function failure(e: unknown) {
  if (e instanceof Invalid) return json({ error: e.message }, 400);
  if (e instanceof z.ZodError)
    return json(
      { error: "Check " + e.issues[0].path.join(".") + " and try again." },
      400,
    );
  return json(
    {
      error:
        "Admin service unavailable. Check the admin database and service settings.",
    },
    503,
  );
}
export async function GET(req: NextRequest) {
  try {
    if (!(await session(req))) {
      const nonce = random();
      const r = json({ clientId: process.env.GOOGLE_CLIENT_ID, nonce }, 401);
      r.cookies.set("ss_challenge", nonce, { ...options, maxAge: 300 });
      return r;
    }
    return json({
      content: await read(),
      logs: await db().adminActivityLog.findMany({
        take: 100,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
    });
  } catch (e) {
    return failure(e);
  }
}
async function login(req: NextRequest, credential: string) {
  const nonce = req.cookies.get("ss_challenge")?.value;
  const deny = () =>
    json({ error: "Only the verified owner can sign in." }, 403);
  if (!nonce || !email() || !process.env.GOOGLE_CLIENT_ID) return deny();
  const [h, p, s, ...extra] = credential.split(".");
  if (!s || extra.length) return deny();
  const header = JSON.parse(Buffer.from(h, "base64url").toString());
  if (header.alg !== "RS256") return deny();
  const { keys } = await (
    await fetch("https://www.googleapis.com/oauth2/v3/certs", {
      next: { revalidate: 900 },
    })
  ).json();
  const key = keys.find((k: { kid: string }) => k.kid === header.kid);
  if (
    !key ||
    !verify(
      "RSA-SHA256",
      Buffer.from(h + "." + p),
      createPublicKey({ key, format: "jwk" }),
      Buffer.from(s, "base64url"),
    )
  )
    return deny();
  const claims = JSON.parse(Buffer.from(p, "base64url").toString());
  if (
    !["accounts.google.com", "https://accounts.google.com"].includes(
      claims.iss,
    ) ||
    claims.aud !== process.env.GOOGLE_CLIENT_ID ||
    claims.nonce !== nonce ||
    claims.email_verified !== true ||
    claims.email?.toLowerCase() !== email() ||
    !(claims.exp > Date.now() / 1000) ||
    !claims.sub
  )
    return deny();
  const token = random();
  await db().adminSession.create({
    data: {
      tokenHash: hash(token),
      googleSubject: claims.sub,
      verifiedEmail: email()!,
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  const r = json({ ok: true });
  r.cookies.delete("ss_challenge");
  r.cookies.set(cookie, token, { ...options, maxAge: 3600 });
  return r;
}
async function upload(req: NextRequest, actor: string) {
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || file.size > 5242880)
    throw new Invalid("Choose an image up to 5 MB.");
  const image = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 20000000,
  });
  const meta = await image.metadata().catch(() => null);
  if (!meta || !["png", "jpeg", "webp"].includes(meta.format))
    throw new Invalid("Use PNG, JPEG or WebP.");
  const bytes = await image.rotate().toBuffer();
  const id = hash(bytes.toString("base64"));
  const public_id = "studysparks/admin/" + id;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHash("sha256")
    .update(
      "overwrite=false&public_id=" +
        public_id +
        "&timestamp=" +
        timestamp +
        process.env.CLOUDINARY_API_SECRET,
    )
    .digest("hex");
  const form = new FormData();
  for (const [k, v] of Object.entries({
    public_id,
    timestamp,
    signature,
    overwrite: "false",
    api_key: process.env.CLOUDINARY_API_KEY!,
  }))
    form.set(k, v);
  form.set("file", new Blob([new Uint8Array(bytes)]), "upload." + meta.format);
  const res = await fetch(
    "https://api.cloudinary.com/v1_1/" +
      process.env.CLOUDINARY_CLOUD_NAME +
      "/image/upload",
    { method: "POST", body: form },
  );
  const asset = await res.json();
  if (!res.ok || asset.public_id !== public_id || !asset.secure_url)
    throw new Invalid(
      "Cloudinary upload failed. Check the selected environment.",
    );
  const old = await db().mediaAsset.findUnique({ where: { id } });
  const item: Item = {
    id,
    version: old?.version || 0,
    name: file.name.replace(/[<>]/g, "").slice(0, 150) || "Image",
    url: asset.secure_url,
    width: asset.width,
    heightPx: asset.height,
    format: asset.format,
    bytes: bytes.length,
  };
  await save("media", [item], actor, item);
}
let count = 0,
  reset = 0;
export async function POST(req: NextRequest) {
  try {
    if (
      !req.headers.get("origin") ||
      new URL(req.headers.get("origin")!).host !== req.headers.get("host") ||
      req.headers.get("x-admin") !== "1"
    )
      return json({ error: "Invalid origin" }, 403);
    if (Date.now() > reset) {
      count = 0;
      reset = Date.now() + 60000;
    }
    if (++count > 90) return json({ error: "Please retry in a minute." }, 429);
    if (Number(req.headers.get("content-length")) > 5400000)
      return json({ error: "Upload too large" }, 413);
    const multipart = req.headers
      .get("content-type")
      ?.startsWith("multipart/form-data");
    const body = multipart ? {} : await req.json();
    if (body.credential) return await login(req, body.credential);
    const s = await session(req);
    if (!s) return json({ error: "Sign in again." }, 401);
    if (body.logout) {
      await db().adminSession.delete({ where: { tokenHash: s.tokenHash } });
      const r = json({ ok: true });
      r.cookies.delete(cookie);
      return r;
    }
    if (body.action) return json(await removeAdminContent(body, s.verifiedEmail));
    if (multipart) await upload(req, s.verifiedEmail);
    else {
      const k = z.enum(sections).parse(body.section);
      const items = z
        .array(
          z
            .object({
              id: z.string().max(100),
              version: z.number().int().nonnegative(),
            })
            .passthrough(),
        )
        .min(1)
        .max(k === "links" ? 100 : 1)
        .parse(body.items);
      await save(k, items as Item[], s.verifiedEmail);
    }
    return json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}

import { read } from "@/lib/admin/db";
export async function GET(req: Request) {
  let target = new URL("/favicon.ico", req.url).href;
  try {
    const c = await read();
    target = c.media.find((x) => x.id === c.brand[0]?.icon)?.url || target;
  } catch {}
  return Response.redirect(target, 302);
}

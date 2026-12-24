import { read } from "@/lib/admin/db";
import { visible } from "@/lib/admin/content";
export async function GET() {
  try {
    return Response.json(visible(await read()), {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=15" },
    });
  } catch {
    return Response.json(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

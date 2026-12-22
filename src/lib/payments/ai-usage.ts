import { db } from "@/lib/db";
import { AI_TOOLS, type ToolId } from "./razorpay-plans";

export async function withFreeUse(userId: string, id: ToolId, run: (remaining: number | null) => Promise<Response>) {
  try {
    return await reserveAndRun(userId, id, run);
  } catch (error) {
    if (!(error instanceof Error && error.name.startsWith("PrismaClient"))) throw error;
    console.error("AI tool access check failed", id, error);
    return Response.json(
      { error: "We couldn’t verify your AI tool access. Please try again later." },
      { status: 503 }
    );
  }
}

// Reserve before calling the provider. A conditional update protects the final
// free use even when two tabs submit at once. Never hold a DB lock during AI work.
async function reserveAndRun(userId: string, id: ToolId, run: (remaining: number | null) => Promise<Response>) {
  const tool = AI_TOOLS[id];
  const profile = await db.profile.upsert({ where: { userId }, create: { userId }, update: {} });
  if (profile[tool.unlocked]) return run(null);
  const [reserved] = await db.profile.updateManyAndReturn({
    where: { userId, [tool.used]: { lt: tool.limit } },
    data: { [tool.used]: { increment: 1 } },
  });
  if (!reserved) {
    return Response.json({
      error: `You've used all ${tool.limit} free uses of ${tool.name}. Upgrade for lifetime access.`,
      planId: id,
    }, { status: 403 });
  }
  let completed = false;
  try {
    const response = await run(tool.limit - reserved[tool.used]);
    completed = response.ok;
    return response;
  } finally {
    if (!completed) {
      await db.profile.update({ where: { userId }, data: { [tool.used]: { decrement: 1 } } });
    }
  }
}

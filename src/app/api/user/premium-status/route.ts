import { AI_TOOLS } from "@/lib/payments/razorpay-plans";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

// Never log the connection string, request, raw Prisma errors or profile values.
async function logUsageFailure(error: unknown) {
  const code = error instanceof Error && "code" in error ? error.code : null;
  const prismaCode = typeof code === "string" && /^P\d{4}$/.test(code) ? code : "unknown";
  if (prismaCode !== "P2022") {
    console.error("[ai-usage]", { prismaCode });
    return;
  }

  try {
    const url = new URL(process.env.DATABASE_URL ?? "");
    const endpoint = url.hostname.match(/^(ep-[a-z0-9-]+)\..+\.neon\.tech$/)?.[1];
    const schema = url.searchParams.get("schema") || "public";
    const [metadata] = await db.$queryRaw<
      { database: string; active_schema: string | null; columns: string[] }[]
    >`
      SELECT current_database()::text AS database, current_schema()::text AS active_schema,
        ARRAY(
          SELECT column_name::text FROM information_schema.columns
          WHERE table_schema = ${schema} AND table_name = 'Profile'
          ORDER BY ordinal_position
        ) AS columns
    `;
    const expected = Object.values(AI_TOOLS).flatMap(tool => [tool.used, tool.unlocked]);
    console.error("[ai-usage]", JSON.stringify({
      prismaCode,
      endpoint: endpoint?.replace(/-pooler$/, "") ?? "unrecognized",
      database: metadata.database,
      activeSchema: metadata.active_schema,
      profileSchema: schema,
      profileVisible: metadata.columns.length > 0,
      present: expected.filter(name => metadata.columns.includes(name)),
      missing: expected.filter(name => !metadata.columns.includes(name)),
    }));
  } catch {
    console.error("[ai-usage]", { prismaCode, metadataUnavailable: true });
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profile = await db.profile.findUnique({
      where: { userId: user.id },
      select: {
        tenQuestionTrialsUsed: true,
        resumeGenerationsUsed: true,
        hasUnlockedTenQuestions: true,
        hasUnlockedResume: true,
        doubtsUsed: true,
        pdfGenerationsUsed: true,
        hasUnlockedDoubts: true,
        hasUnlockedPdf: true,
      },
    });

    return NextResponse.json({
      tenQuestionTrialsUsed: profile?.tenQuestionTrialsUsed ?? 0,
      resumeGenerationsUsed: profile?.resumeGenerationsUsed ?? 0,
      hasUnlockedTenQuestions: profile?.hasUnlockedTenQuestions ?? false,
      hasUnlockedResume: profile?.hasUnlockedResume ?? false,
      doubtsUsed: profile?.doubtsUsed ?? 0,
      pdfGenerationsUsed: profile?.pdfGenerationsUsed ?? 0,
      hasUnlockedDoubts: profile?.hasUnlockedDoubts ?? false,
      hasUnlockedPdf: profile?.hasUnlockedPdf ?? false,
      maxDoubts: AI_TOOLS.doubts.limit,
      maxPdfGenerations: AI_TOOLS.pdf.limit,
      maxTenQuestionTrials: AI_TOOLS.exam_10q.limit,
      maxResumeGenerations: AI_TOOLS.resume.limit,
    });
  } catch (error) {
    await logUsageFailure(error);
    return NextResponse.json(
      { error: "Could not fetch premium status" },
      { status: 500 }
    );
  }
}

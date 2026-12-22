import { AI_TOOLS } from "@/lib/payments/razorpay-plans";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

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
    console.error("premium-status error:", error);
    return NextResponse.json(
      { error: "Could not fetch premium status" },
      { status: 500 }
    );
  }
}

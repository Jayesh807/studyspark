import { withFreeUse } from "@/lib/payments/ai-usage";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { answerGroundedDoubt, createEmbedding } from "@/lib/study/ai";
import { getStudyTextQuality } from "@/lib/study/chunking";
import { rankStudySources } from "@/lib/study/similarity";
import { STUDY_LIMITS } from "@/lib/study/types";

export const runtime = "nodejs";

const doubtSchema = z.object({
  question: z.string().trim().min(3).max(500),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { documentId } = await params;

  try {
    const body = await req.json();
    const parsed = doubtSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid question" },
        { status: 400 }
      );
    }

    const document = await db.studyDocument.findFirst({
      where: { id: documentId, userId: user.id },
      include: { chunks: true },
    });

    if (!document) {
      return NextResponse.json({ error: "Study document not found." }, { status: 404 });
    }

    const usefulChunks = document.chunks.filter((chunk) =>
      getStudyTextQuality(chunk.content).looksUseful
    );

    if (usefulChunks.length === 0) {
      return NextResponse.json({
        answer:
          "I could not find readable study text in this indexed PDF. Please re-upload the PDF after the parser fix, or upload a clearer text-selectable PDF.",
        found: false,
        sources: [],
      });
    }

    const questionEmbedding = await createEmbedding(parsed.data.question);
    let sources = rankStudySources(
      questionEmbedding,
      usefulChunks,
      STUDY_LIMITS.maxRetrievedChunks
    );

    if (sources.length === 0 || sources[0]?.score < STUDY_LIMITS.minDoubtSimilarity) {
      sources = usefulChunks.slice(0, 3).map((chunk) => ({
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        score: 0.5,
      }));
    }

    // Verify source content is actually readable before sending to AI
    // (catches garbled text from older indexed documents)
    const combinedSourceText = sources.map((s) => s.content).join(" ");
    const sourceQuality = getStudyTextQuality(combinedSourceText);
    if (!sourceQuality.looksUseful) {
      return NextResponse.json({
        answer:
          "This PDF contains garbled or unreadable text (possibly a scanned or font-encoded document). Please delete and re-upload the PDF, or upload a clearer text-selectable version.",
        found: false,
        sources: [],
      });
    }

    return await withFreeUse(user.id, "doubts", async (remainingDoubts) => {
      const answer = await answerGroundedDoubt(parsed.data.question, sources);
      await db.studyDocument.update({
        where: { id: document.id },
        data: { doubtCount: { increment: 1 } },
      });

      const sourcePages = sources.filter(
        (source, index, all) =>
          all.findIndex((item) => item.pageNumber === source.pageNumber) === index
      );

      return NextResponse.json({
        answer,
        found: true,
        sources: sourcePages.map((source) => ({
          pageNumber: source.pageNumber,
          score: source.score,
        })),
        remainingDoubts,
      });
    });
  } catch (error) {
    console.error("Study doubt error:", error);
    const message =
      error instanceof Error ? error.message : "Could not answer this doubt.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { withFreeUse } from "@/lib/payments/ai-usage";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { formatStudyTextForPdf } from "@/lib/study/ai";
import { validateDocumentText } from "@/lib/study/pdf-unicode";
import { buildCompleteHtmlDocument, generatePdfWithPuppeteer } from "@/lib/study/pdf-generator";

import { markdownToBodyHtml } from "@/lib/study/studio-markdown";

export const runtime = "nodejs";

const textToPdfSchema = z.object({
  text: z.string().trim().min(10).max(15000),
  formatTag: z.enum(["english", "hindi", "maths", "summary", "code"]).optional(),
  returnType: z.enum(["pdf", "html"]).optional().default("pdf"),
});

type FormatTag = "english" | "hindi" | "maths" | "summary" | "code";

// Picks a document theme/language when the client doesn't choose one explicitly.
function detectFormatTag(text: string): FormatTag {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const devanagari = text.match(/[ऀ-ॿ]/g)?.length ?? 0;
  if (letters > 0 && devanagari / letters > 0.2) return "hindi";

  if (text.includes("```")) return "code";
  const codeLines = text
    .split(/\r?\n/)
    .filter((line) => /[{};]\s*$|^\s*(def|class|function|import|const|let|var|public|#include)\b/.test(line)).length;
  if (codeLines >= 3) return "code";

  const looksLikeMath =
    /\$[^$\s][^$]*\$|[\\](?:frac|sqrt|sum|int|alpha|beta|theta|pi)\b|[=^]\s*[\w(]/.test(text);
  if (looksLikeMath && /\d/.test(text)) return "maths";

  return "english";
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      {
        status: 401,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      }
    );
  }

  try {
    const body = await req.json();
    const parsed = textToPdfSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Paste between 10 and 15,000 characters to create a PDF." },
        {
          status: 400,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    return await withFreeUse(user.id, "pdf", async () => {
      const rawInputText = parsed.data.text;
      const formatTag: FormatTag = parsed.data.formatTag ?? detectFormatTag(rawInputText);

      // AI formatting step with formatTag mode
      const formattedMarkdown = await formatStudyTextForPdf(rawInputText, formatTag);

      // Validate & normalize text before PDF generation
      const safeTextBeforeHtml = validateDocumentText(formattedMarkdown);

      // Keep real headings inline. Older model responses may still include a placeholder.
      const placeholder = /^(?:#{1,3}\s+)?(?:\*\*)?study (?:document|notes)(?:\*\*)?[ \t]*\r?\n+/i;
      const markdown = safeTextBeforeHtml.trim();
      const bodyHtml = markdownToBodyHtml(
        placeholder.test(rawInputText.trim()) ? markdown : markdown.replace(placeholder, ""),
        formatTag !== "code",
      );

      // Build complete HTML with embedded local Devanagari fonts & UTF-8 meta
      const html = buildCompleteHtmlDocument(bodyHtml, {
        studio: true,
        includeMathJax: false,
        lang: formatTag === "hindi" ? "hi" : "en",
        formatTag,
      });

      const returnType = parsed.data.returnType;

      // If client requested HTML directly (for instant mobile WebView preview), return HTML directly
      if (returnType === "html") {
        return new Response(html, {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }

      // Generate PDF via Puppeteer (local) or HTML auto-print fallback (Netlify)
      const { buffer, isHtml } = await generatePdfWithPuppeteer(html);

      if (isHtml) {
        return new Response(new Uint8Array(buffer), {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }

      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="study-sparks-notes.pdf"',
          "Cache-Control": "no-store",
        },
      });
    });
  } catch (error) {
    console.error("Text to PDF error:", error);
    const message = error instanceof Error ? error.message : "Could not create PDF.";
    return NextResponse.json(
      { error: message },
      {
        status: 500,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      }
    );
  }
}

import Link from "next/link";
import { ArrowUpRight, ShieldCheck, FileText, Images, Minimize2, ScanFace, QrCode, FilePenLine, Files, Calculator } from "lucide-react";
import { freeTools } from "@/content/free-tools";
import { freeToolIds } from "@/content/tool-links";
import { cn } from "@/lib/utils";

const cardIcons = {
  textPdf: { icon: FileText, color: "text-rose-600 dark:text-rose-300 bg-rose-500/10" },
  converter: { icon: Images, color: "text-sky-600 dark:text-sky-300 bg-sky-500/10" },
  compressor: { icon: Minimize2, color: "text-teal-700 dark:text-teal-300 bg-teal-500/10" },
  passport: { icon: ScanFace, color: "text-violet-600 dark:text-violet-300 bg-violet-500/10" },
  qr: { icon: QrCode, color: "text-indigo-600 dark:text-indigo-300 bg-indigo-500/10" },
  exam: { icon: FilePenLine, color: "text-orange-700 dark:text-orange-300 bg-orange-500/10" },
  pdfKit: { icon: Files, color: "text-red-600 dark:text-red-300 bg-red-500/10" },
  grades: { icon: Calculator, color: "text-blue-600 dark:text-blue-300 bg-blue-500/10" },
};

export function FreeTools() {
  return (
    <section id="free-tools" aria-labelledby="free-tools-title" className="scroll-mt-20 border-y border-border/60 bg-muted/20 px-5 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-12">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck size={14} strokeWidth={1.7} /> No sign-in or uploads
          </span>
          <h2 id="free-tools-title" className="mt-4 text-balance text-3xl font-medium leading-[1.12] tracking-[-0.045em] text-foreground sm:text-5xl">
            Free tools for <span className="text-gradient">student life</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-pretty text-sm font-normal leading-relaxed text-muted-foreground sm:mt-4 sm:text-base">
            Submit an assignment, prepare an exam application or share a class project. Your files and QR details stay in your browser.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {freeToolIds.map(id => {
            const tool = freeTools[id];
            const { icon: Icon, color } = cardIcons[id];
            return (
              <Link key={id} href={tool.href} prefetch={false}
                className="group flex flex-col rounded-2xl border border-border/80 bg-card p-5 transition-[border-color,background-color] hover:border-primary/40 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-primary sm:p-6">
                <div className="flex items-start justify-between">
                  <span className={cn("flex size-9 items-center justify-center rounded-lg", color)}>
                    <Icon size={19} strokeWidth={1.65} aria-hidden />
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground/70 transition-colors group-hover:text-primary" aria-hidden />
                </div>
                <h3 className="mt-5 text-base font-semibold tracking-[-0.02em] sm:text-lg">{tool.name}</h3>
                <p className="mt-2 text-sm font-normal leading-relaxed text-muted-foreground">{tool.summary}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

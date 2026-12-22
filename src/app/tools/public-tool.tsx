import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { JsonLd } from "@/components/seo/json-ld";
import { freeTools } from "@/content/free-tools";
import { freeToolIds, type FreeToolId } from "@/content/tool-links";
import { createPageMetadata } from "@/lib/seo/metadata";
import { absoluteUrl } from "@/lib/seo/site";
import "./public-tools.css";

export function toolMetadata(id: FreeToolId) {
  const { title, description, href } = freeTools[id];
  return createPageMetadata({ title, description, path: href, image: "/icon-512.png" });
}

// Each route imports only its own editor. The heading is rendered by the editor.
export function PublicTool({ id, children }: { id: FreeToolId; children: ReactNode }) {
  const tool = freeTools[id];
  const url = absoluteUrl(tool.href);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <JsonLd id="tool-schema" data={[
        {
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: tool.name,
          description: tool.description,
          url,
          applicationCategory: "UtilitiesApplication",
          operatingSystem: "Any",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
            { "@type": "ListItem", position: 2, name: tool.name, item: url },
          ],
        },
      ]} />
      <div className="print:hidden"><Navbar /></div>
      <main className="mx-auto max-w-6xl px-3 pt-28 pb-16 sm:px-6 print:p-0">
        <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground print:hidden">
          <Link href="/" className="hover:underline">Home</Link>
          <ChevronRight size={14} aria-hidden />
          <span aria-current="page">{tool.name}</span>
        </nav>
        <div className={id === "textPdf" ? "pdf-studio" : "dark rounded-3xl border border-slate-800 bg-slate-950 p-3 text-slate-100 shadow-lg sm:p-6 print:border-0 print:bg-white print:p-0 print:shadow-none"}>
          {children}
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-[1.5fr_1fr] print:hidden">
          <section className="min-w-0 px-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">How to use {tool.name}</h2>
            <ol className="mt-5 space-y-4">
              {tool.steps.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-relaxed">
                  <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-violet-500/10 text-xs font-bold text-violet-700 dark:text-violet-300">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="mt-6 rounded-xl bg-violet-500/5 p-4 text-sm leading-relaxed">{tool.tip}</p>
          </section>
          <nav aria-label="More free tools" className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-lg font-semibold">More free tools</h2>
            {freeToolIds.filter(key => key !== id).map(key => (
              <Link key={key} href={freeTools[key].href} prefetch={false}
                className="flex items-center justify-between gap-3 border-b border-border py-3 text-sm font-medium last:border-0 hover:text-violet-600 dark:hover:text-violet-300">
                {freeTools[key].name} <ArrowRight className="size-4 shrink-0" />
              </Link>
            ))}
          </nav>
        </div>
      </main>
      <div className="print:hidden"><Footer /></div>
    </div>
  );
}

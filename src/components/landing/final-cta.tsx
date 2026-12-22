"use client";

import Link from "next/link";
import { m } from "framer-motion";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function FinalCta() {
  return (
    <section
      className="relative px-4 py-20 sm:py-28"
      aria-label="Call to action"
    >
      <div className="mx-auto max-w-5xl">
        <m.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-2xl border border-border bg-card text-foreground"
        >

          <div className="relative flex flex-col items-center gap-6 px-6 py-16 text-center sm:px-12 sm:py-20">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              <CheckCircle2 className="size-3.5" />
              Core tools are currently free - no credit card required
            </span>
            <h2 className="max-w-2xl text-balance text-3xl font-medium tracking-[-0.035em] text-foreground sm:text-4xl md:text-5xl">
              Ready to organize your study week?
            </h2>
            <p className="max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
              Start with one workspace for tasks, focus sessions, analytics, and
              practical study tools. Keep your academic planning calmer without
              juggling separate tabs.
            </p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button
                size="lg"
                asChild
                className="h-11 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground shadow-none hover:bg-primary/90"
              >
                <Link href="/signup">
                  Get Started Free
                  <ArrowRight className="size-4 ml-1" />
                </Link>
              </Button>
              <Button
                size="lg"
                asChild
                className="h-11 rounded-lg border border-border bg-transparent px-6 text-sm font-medium text-foreground shadow-none hover:bg-muted"
              >
                <Link href="/features">
                  <Sparkles className="size-4 mr-1" />
                  Explore Features
                </Link>
              </Button>
            </div>
          </div>
        </m.div>
      </div>
    </section>
  );
}

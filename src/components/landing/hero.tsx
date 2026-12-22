"use client";

import Link from "next/link";
import { m } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const container = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0 },
  },
};

const item = {
  hidden: { opacity: 1, y: 0 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export function Hero() {
  return (
    <section
      className="relative isolate flex min-h-[calc(100vh-5rem)] items-center overflow-hidden pt-28 pb-20 sm:pt-32 sm:pb-28"
      aria-label="Hero"
    >
      <div className="relative mx-auto w-full max-w-[1600px] px-6 sm:px-10 lg:px-[6vw]">
        <m.div
          variants={container}
          initial="hidden"
          animate="visible"
          className="mx-auto flex w-full max-w-[90rem] flex-col items-center gap-5 text-center [container-type:inline-size] sm:gap-6"
        >
          <m.h1
            variants={item}
            className="w-full text-[min(6.4cqw,7.25rem)] font-medium leading-[1.06] tracking-[-0.055em] text-foreground"
          >
            <span className="block whitespace-nowrap"><span className="text-gradient">AI Study</span> Tools to Create Quizzes</span>
            <span className="block whitespace-nowrap">
              Study Guides & Practice Tests
            </span>
          </m.h1>

          <m.p
            variants={item}
            className="max-w-3xl text-pretty text-sm font-normal leading-relaxed text-muted-foreground sm:text-base"
          >
            StudySparks helps students turn PDFs and notes into AI quizzes,
            practice tests and study guides. Ask doubts, build resumes, and use
            free tools for PDF editing, image conversion, compression, passport
            photos, exam form resizing, QR codes, grade calculations and focus
            sessions.
          </m.p>

          <m.div
            variants={item}
            className="mt-1 flex flex-wrap items-center justify-center gap-3"
          >
            <Button
              size="lg"
              asChild
              className="h-12 rounded-xl bg-[#c4b5fd] px-6 text-sm font-medium text-[#211b36] shadow-none transition-colors hover:bg-[#b6a3fa]"
            >
              <Link href="/signup">
                Start for free
                <ArrowRight className="ml-2 size-5" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="h-12 rounded-xl border-border bg-transparent px-6 text-sm font-medium shadow-none transition-colors hover:bg-muted"
            >
              <Link href="/features">See features</Link>
            </Button>
          </m.div>
        </m.div>
      </div>
    </section>
  );
}

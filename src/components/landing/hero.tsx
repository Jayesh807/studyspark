"use client";

import Link from "next/link";
import { m } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHeroCopy } from "@/components/site-content";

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
  const { heading1, heading2, description, banner } = useHeroCopy();
  const words = heading1.split(/\s+/);
  const accent = words.slice(0, 2).join(" ");
  const rest = words.slice(2).join(" ");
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
          {banner?.name && <span className="text-sm text-violet-200">{banner.name}</span>}
          <m.h1
            variants={item}
            className="w-full text-[min(6.4cqw,7.25rem)] font-medium leading-[1.06] tracking-[-0.055em] text-foreground"
          >
            <span className="block whitespace-nowrap">
              <span className="text-gradient">{accent}</span>{rest && " " + rest}
            </span>
            <span className="block whitespace-nowrap">
              {heading2}
            </span>
          </m.h1>

          <m.p
            variants={item}
            className="max-w-3xl text-pretty text-sm font-normal leading-relaxed text-muted-foreground sm:text-base"
          >
            {description}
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
              <Link href={banner?.url || "/signup"}>
                {banner?.url ? banner.button || "Learn more" : "Start for free"}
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

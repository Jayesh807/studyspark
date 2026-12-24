"use client";

import Link from "next/link";
import {Heart} from "lucide-react";
import {Links} from "@/components/site-content";
import { Logo } from "./logo";
import { FOOTER_LINK_GROUPS } from "@/content/navigation";

interface FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

const COLUMNS: FooterColumn[] = FOOTER_LINK_GROUPS;

export function Footer() {
  return (
    <footer className="relative mt-12 border-t border-violet-500/10 bg-background/60 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
        {/* Top section: Brand + Columns */}
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-6">
          {/* Brand block — spans 2 columns on large screens */}
          <div className="col-span-2">
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              A calm, beautifully crafted productivity workspace for students.
              Manage tasks, plan your calendar, track focus sessions, and view
              study analytics — all in one place.
            </p>
            {/* Socials */}
            <div className="mt-5 flex items-center gap-3">
              <Links place="Footer" />
            </div>
          </div>

          {/* Navigation columns */}
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {column.title}
              </h3>
              <ul className="mt-3 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-xs text-muted-foreground transition-colors hover:text-violet-600 dark:hover:text-violet-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-violet-500/10 pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Study Sparks. Crafted with{" "}
            <Heart className="inline size-3.5 fill-fuchsia-500 text-fuchsia-500" />
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Made for students, by students
          </p>
        </div>
      </div>
    </footer>
  );
}

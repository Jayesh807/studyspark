"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, LazyMotion, domAnimation } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  ArrowRight,
  ChevronDown,
  Percent,
  Calendar,
  Timer,
  Crown,
  Home,
  Sparkles,
  Briefcase,
  BookOpen,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppStore } from "@/lib/store";
import { Logo } from "./logo";
import { toolIcons } from "./tool-icons";
import { freeToolIds, toolLinks } from "@/content/tool-links";
import { cn } from "@/lib/utils";

const TOOLS = [
  ...freeToolIds.map(id => ({
    name: toolLinks[id].name,
    description: toolLinks[id].short,
    href: toolLinks[id].href,
    icon: toolIcons[id].icon,
  })),
  {
    name: "Pomodoro Timer",
    description: "Focus timer for study sessions",
    href: "/tools/pomodoro-timer",
    icon: Timer,
  },
  {
    name: "Percentage Calculator",
    description: "Marks & grade percentages",
    href: "/tools/percentage-calculator",
    icon: Percent,
  },
  {
    name: "Age Calculator",
    description: "Calculate exact age in days/hours",
    href: "/tools/age-calculator",
    icon: Calendar,
  },
];

export function Navbar() {
  const setView = useAppStore((s) => s.setView);
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goHome = () => {
    setOpen(false);
    if (pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    router.push("/");
  };

  const openAuth = (view: "login" | "signup") => {
    setOpen(false);
    setView(view);
  };

  return (
    <LazyMotion features={domAnimation}>
      <motion.header
        initial={false}
        className={cn(
          "fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-background/95 px-4 backdrop-blur-xl transition-shadow duration-300",
          scrolled && "shadow-sm"
        )}
      >
        <nav
          className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between gap-3"
          aria-label="Primary"
        >
          <Logo onClick={goHome} />

          {/* Desktop Navigation Links */}
          <ul className="hidden items-center gap-1 lg:flex">
            {/* Home */}
            <li>
              <Link
                href="/"
                prefetch={true}
                onClick={goHome}
                className={cn(
                  "relative inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  pathname === "/" ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Home className={cn("size-4", pathname === "/" ? "text-primary" : "text-muted-foreground")} strokeWidth={1.6} />
                <span>Home</span>
                {pathname === "/" && (
                  <span className="absolute -bottom-2 left-3 right-3 h-0.5 rounded-full bg-primary" />
                )}
              </Link>
            </li>

            {/* Features */}
            <li>
              <Link
                href="/features"
                prefetch={true}
                className={cn(
                  "relative inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  pathname === "/features" ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Sparkles className={cn("size-4", pathname === "/features" ? "text-violet-400" : "text-slate-400")} />
                <span>Features</span>
                {pathname === "/features" && (
                  <span className="absolute -bottom-2 left-3 right-3 h-0.5 rounded-full bg-primary" />
                )}
              </Link>
            </li>

            {/* Free Tools Dropdown */}
            <li>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer",
                      pathname.startsWith("/tools") ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Briefcase className={cn("size-4", pathname.startsWith("/tools") ? "text-violet-400" : "text-slate-400")} />
                    <span>Free Tools</span>
                    <ChevronDown className="size-3.5 opacity-70" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="grid max-h-[75vh] overflow-y-auto w-[min(40rem,94vw)] grid-cols-2 gap-1 rounded-2xl border-violet-500/15 bg-popover p-2 shadow-xl">
                  {TOOLS.map((tool) => (
                    <DropdownMenuItem
                      key={tool.name}
                      asChild
                      className="rounded-xl cursor-pointer hover:bg-violet-500/10 p-0"
                    >
                      <Link
                        href={tool.href}
                        prefetch={false}
                        className="flex items-start gap-3 p-2.5 w-full"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-300">
                          <tool.icon className="size-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{tool.name}</p>
                          <p className="text-xs text-muted-foreground">{tool.description}</p>
                        </div>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>

            {/* Study Guides */}
            <li>
              <Link
                href="/guides"
                prefetch={true}
                className={cn(
                  "relative inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  pathname.startsWith("/guides") ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <BookOpen className={cn("size-4", pathname.startsWith("/guides") ? "text-violet-400" : "text-slate-400")} />
                <span>Study Guides</span>
                {pathname.startsWith("/guides") && (
                  <span className="absolute -bottom-2 left-3 right-3 h-0.5 rounded-full bg-primary" />
                )}
              </Link>
            </li>

            {/* Premium Button */}
            <li>
              <Link
                href="/#pricing"
                onClick={(e) => {
                  if (pathname === "/") {
                    e.preventDefault();
                    window.document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth" });
                  }
                }}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-muted/40 px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Crown className="size-4 text-amber-500" strokeWidth={1.7} />
                <span>Premium</span>
              </Link>
            </li>
          </ul>

          {/* Vertical Divider & Desktop Auth Buttons */}
          <div className="hidden items-center gap-2 lg:flex">
            <div className="mx-1 h-5 w-px bg-border" />

            <Button
              variant="outline"
              size="sm"
              asChild
              className="h-9 rounded-lg border-border bg-transparent px-3.5 text-sm font-medium text-foreground shadow-none transition-colors hover:bg-muted hover:text-foreground"
            >
              <Link href="/login" onClick={() => openAuth("login")}>
                <User className="mr-1.5 h-4 w-4 text-slate-500" />
                Login
              </Link>
            </Button>
            <Button
              size="sm"
              asChild
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <Link href="/signup" onClick={() => openAuth("signup")}>
                Get Started
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </div>

          {/* Mobile Menu Trigger & Content */}
          {mounted && (
            <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-80 border-violet-500/10 bg-background/95 backdrop-blur-xl flex flex-col justify-between"
            >
              <div className="min-h-0 flex-1 overflow-y-auto">
                <SheetTitle className="px-2 pt-2">
                  <Logo onClick={goHome} />
                </SheetTitle>
                <div className="flex flex-col gap-1 px-2 pt-6">
                  <Link
                    href="/features"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-violet-500/10"
                  >
                    Features
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </Link>

                  <Link
                    href="/#pricing"
                    onClick={(e) => {
                      setOpen(false);
                      if (pathname === "/") {
                        e.preventDefault();
                        window.document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth" });
                      }
                    }}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-extrabold text-amber-300 bg-amber-400/10 border border-amber-400/30 transition-colors hover:bg-amber-400/20"
                  >
                    <span className="flex items-center gap-2">
                      <Crown className="h-4 w-4 fill-amber-300 text-amber-300 animate-pulse" />
                      <span>Premium</span>
                    </span>
                    <ArrowRight className="size-4 text-amber-400" />
                  </Link>

                  <Link
                    href="/guides"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-violet-500/10"
                  >
                    Study Guides
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </Link>

                  <Link
                    href="/about"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-violet-500/10"
                  >
                    About
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </Link>

                  <Link
                    href="/contact"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-violet-500/10"
                  >
                    Contact
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </Link>

                  {/* Mobile Tools Subsection */}
                  <div className="my-2 border-y border-violet-500/10 py-2">
                    <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                      Free Student Tools
                    </p>
                    {TOOLS.map((t) => (
                      <Link
                        key={t.href}
                        href={t.href}
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium text-muted-foreground hover:text-foreground transition-colors hover:bg-violet-500/10"
                      >
                        <span className="flex items-center gap-2">
                          <t.icon className="size-3.5 text-violet-500" />
                          {t.name}
                        </span>
                        <ArrowRight className="size-3 text-muted-foreground" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-violet-500/10 p-4">
                <SheetClose asChild>
                  <Button
                    variant="outline"
                    asChild
                    className="w-full rounded-xl"
                  >
                    <Link href="/login" onClick={() => openAuth("login")}>
                      Login
                    </Link>
                  </Button>
                </SheetClose>
                <SheetClose asChild>
                  <Button
                    asChild
                    className="w-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-500/25 hover:brightness-110 rounded-xl"
                  >
                    <Link href="/signup" onClick={() => openAuth("signup")}>
                      Get Started
                      <ArrowRight className="size-4 ml-1" />
                    </Link>
                  </Button>
                </SheetClose>
              </div>
            </SheetContent>
            </Sheet>
          )}
        </nav>
      </motion.header>
    </LazyMotion>
  );
}

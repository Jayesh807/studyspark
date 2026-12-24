"use client";

import {Placement} from "@/components/site-content";
import "@/styles/dashboard.css";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { getViewForRoute } from "@/lib/routes";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { CommandPalette } from "./command-palette";
import { QuickAddFAB } from "./quick-add-fab";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { OnboardingTour } from "./onboarding-tour";
import { PageLoader } from "@/components/shared/feedback";
import { Home, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { parseISO } from "date-fns";
import { playBell } from "./pages/focus-timer";
import { toast } from "sonner";
import type { Exam } from "@/lib/types";

function NotFoundPage() {
  const setView = useAppStore((s) => s.setView);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative"
      >
        <motion.div
          animate={{ rotate: [0, 5, -5, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className="text-[120px] sm:text-[160px] font-black leading-none text-gradient select-none"
        >
          404
        </motion.div>
        <motion.div
          animate={{ y: [0, -8, 0], rotate: [0, 10, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-4 -right-4 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30"
        >
          <Sparkles className="h-5 w-5" />
        </motion.div>
      </motion.div>

      <motion.h2
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
        className="mt-6 text-2xl font-bold tracking-tight"
      >
        Page not found
      </motion.h2>
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className="mt-2 max-w-md text-muted-foreground"
      >
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
        Let&apos;s get you back on track.
      </motion.p>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.4 }}
        className="mt-8"
      >
        <Button
          onClick={() => setView("dashboard")}
          className="gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 text-white shadow-lg shadow-violet-600/25 hover:shadow-xl hover:shadow-violet-600/30"
        >
          <Home className="h-4 w-4" />
          Back to Dashboard
        </Button>
      </motion.div>
    </div>
  );
}

// Lazy-load dashboard pages so the initial bundle stays light
const DashboardHome = dynamic(() => import("./pages/dashboard-home").then((m) => m.DashboardHome), {
  loading: () => <PageLoader />
});
const TodosPage = dynamic(() => import("./pages/todos").then((m) => m.TodosPage), {
  loading: () => <PageLoader />
});
const CalendarPage = dynamic(() => import("./pages/calendar").then((m) => m.CalendarPage), {
  loading: () => <PageLoader />
});
const ExamsPage = dynamic(() => import("./pages/exams").then((m) => m.ExamsPage), {
  loading: () => <PageLoader />
});
const RevisionPlanPage = dynamic(() => import("./pages/revision-plan").then((m) => m.RevisionPlanPage), {
  loading: () => <PageLoader />
});
const StudySearchPage = dynamic(() => import("./pages/study-search").then((m) => m.StudySearchPage), {
  loading: () => <PageLoader />
});
const SubjectsPage = dynamic(() => import("./pages/subjects").then((m) => m.SubjectsPage), {
  loading: () => <PageLoader />
});
const FocusTimerPage = dynamic(() => import("./pages/focus-timer").then((m) => m.FocusTimerPage), {
  loading: () => <PageLoader />,
  ssr: false
});
const TypingChallengePage = dynamic(() => import("./pages/typing-challenge").then((m) => m.TypingChallengePage), {
  loading: () => <PageLoader />,
  ssr: false
});
const AnalyticsPage = dynamic(() => import("./pages/analytics").then((m) => m.AnalyticsPage), {
  loading: () => <PageLoader />,
  ssr: false
});
const ProfilePage = dynamic(() => import("./pages/profile").then((m) => m.ProfilePage), {
  loading: () => <PageLoader />
});
const SettingsPage = dynamic(() => import("./pages/settings").then((m) => m.SettingsPage), {
  loading: () => <PageLoader />
});
const PlannerPage = dynamic(() => import("./pages/planner").then((m) => m.PlannerPage), {
  loading: () => <PageLoader />
});

function PageRouter() {
  const currentView = useAppStore((s) => s.currentView);
  const reduceMotion = useAppStore((s) => s.reduceMotion);
  const scrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: 0,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [currentView, reduceMotion]);

  const renderPage = () => {
    switch (currentView) {
      case "landing":
      case "login":
      case "signup":
      case "dashboard":
        return <DashboardHome />;
      case "todos":
        return <TodosPage />;
      case "calendar":
        return <CalendarPage />;
      case "exams":
        return <ExamsPage />;
      case "revision":
        return <RevisionPlanPage />;
      case "studySearch":
        return <StudySearchPage />;
      case "subjects":
        return <SubjectsPage />;
      case "focus":
        return <FocusTimerPage />;
      case "typing":
        return <TypingChallengePage />;
      case "analytics":
        return <AnalyticsPage />;
      case "planner":
        return <PlannerPage />;
      case "profile":
        return <ProfilePage />;
      case "settings":
        return <SettingsPage />;
      default:
        return <NotFoundPage />;
    }
  };

  return (
    <main ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin scroll-smooth">
      <Placement
        place="Dashboard"
        showBanners={currentView === "dashboard" || currentView === "studySearch"}
      />
      <div className="mx-auto w-full max-w-[1400px] px-3 pt-1 pb-24 sm:p-4 lg:p-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentView}
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}

export function DashboardShell({ children }: { children?: React.ReactNode }) {
  const dashboardTheme = useAppStore((s) => s.dashboardTheme);
  useEffect(() => {
    // Include dialogs rendered outside the dashboard via portals.
    const { dataset } = document.body;
    dataset.dashboardButtons = dashboardTheme;
    if (dashboardTheme !== "sparks") dataset.dashboardTheme = dashboardTheme;
    return () => {
      delete dataset.dashboardButtons;
      delete dataset.dashboardTheme;
    };
  }, [dashboardTheme]);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteSession, setPaletteSession] = useState(0);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  useEffect(() => {
    if (typeof window !== "undefined") {
      const rawView = getViewForRoute(window.location.pathname);
      const view = (rawView === "landing" || rawView === "login" || rawView === "signup") ? "dashboard" : rawView;
      useAppStore.getState().setView(view);
      if (window.location.pathname === "/" || window.location.pathname === "/login" || window.location.pathname === "/signup") {
        window.history.replaceState({ view: "dashboard" }, "", "/dashboard");
      }
    }

    const handlePopState = () => {
      if (typeof window !== "undefined") {
        const rawView = getViewForRoute(window.location.pathname);
        const view = (rawView === "landing" || rawView === "login" || rawView === "signup") ? "dashboard" : rawView;
        useAppStore.getState().setView(view);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const openPalette = useCallback(() => {
    setPaletteSession((s) => s + 1);
    setPaletteOpen(true);
  }, []);

  // Global Cmd+K / Ctrl+K shortcut to open the command palette
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => {
          if (!o) setPaletteSession((s) => s + 1);
          return !o;
        });
      }
      // Quick shortcuts: N → new task, F → focus (when not typing)
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (paletteOpen) return;
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        useAppStore.getState().setView("todos");
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        useAppStore.getState().setView("focus");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [paletteOpen]);

  // Global Upcoming Exams Notification Monitor
  useEffect(() => {
    let examsList: Exam[] = [];
    const notifiedIds = new Set<string>();

    const examDate = (exam: Exam): Date => {
      const base = parseISO(exam.date);
      if (exam.time) {
        const [h, m] = exam.time.split(":").map((v) => Number(v));
        if (!Number.isNaN(h) && !Number.isNaN(m)) {
          base.setHours(h, m, 0, 0);
        }
      }
      return base;
    };

    const fetchExams = async () => {
      try {
        const data = await apiFetch<{ exams: Exam[] }>("/api/exams");
        const now = Date.now();
        // Only keep upcoming/today exams
        examsList = (data.exams ?? []).filter((e) => {
          const target = examDate(e);
          // If already passed, mark as notified so we don't alert
          if (target.getTime() < now) {
            notifiedIds.add(e.id);
            return false;
          }
          return true;
        });
      } catch {
        // ignore fetch errors
      }
    };

    // Initial fetch
    void fetchExams();

    // Re-fetch exams list every 30 seconds
    const fetchIntervalId = setInterval(fetchExams, 30000);

    // Check timer every second
    const tickIntervalId = setInterval(() => {
      const now = Date.now();
      examsList.forEach((e) => {
        if (notifiedIds.has(e.id)) return;
        const target = examDate(e);
        const diff = target.getTime() - now;
        if (diff <= 0) {
          notifiedIds.add(e.id);
          try {
            // Play sound chime arpeggio
            playBell("focus-end");

            // Trigger native mobile PWA & desktop notification
            if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
              const title = "Exam Starting! 📚";
              const options = {
                body: `Your exam "${e.examName}" is starting now! Good luck! 🚀`,
                icon: "/icon-192.png",
                badge: "/favicon-48x48.png",
                tag: `exam-start-${e.id}`,
              };

              if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
                void navigator.serviceWorker.ready.then((reg) => {
                  return reg.showNotification(title, options);
                }).catch(() => {
                  const n = new Notification(title, options);
                  n.onclick = () => { window.focus(); n.close(); };
                });
              } else {
                const n = new Notification(title, options);
                n.onclick = () => { window.focus(); n.close(); };
              }
            } else {
              // Fallback toast inside page
              toast.success(`Exam time! "${e.examName}" starts now! Good luck! 🚀`, {
                duration: 10000,
              });
            }
          } catch {
            // ignore
          }
        }
      });
    }, 1000);

    return () => {
      clearInterval(fetchIntervalId);
      clearInterval(tickIntervalId);
    };
  }, []);

  return (
    <div className="relative flex h-screen overflow-hidden">
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <Topbar onOpenPalette={openPalette} />
        <PageRouter />
      </div>
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        sessionId={paletteSession}
      />
      <QuickAddFAB />
      <MobileBottomNav />
      <OnboardingTour />
    </div>
  );
}

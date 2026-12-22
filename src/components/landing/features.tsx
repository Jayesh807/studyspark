"use client";

import { sectionIconStyle } from "./section-icon-style";

import { m } from 'framer-motion';
import {
  PanelsTopLeft,
  ListChecks,
  TimerReset,
  ChartNoAxesColumn,
  CalendarRange,
  BookMarked,
  School,
  Type,
  AudioLines,
  SquareFunction,
  type LucideIcon,
} from "lucide-react";
import {
  StaggerContainer,
  StaggerItem,
  GlassCard,
} from "@/components/shared/motion";
import { SectionHeading } from "./section-heading";

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
  gradient: string;
}

const FEATURES: Feature[] = [
  {
    icon: PanelsTopLeft,
    title: "Dashboard",
    description:
      "A calm overview of your day — tasks, focus hours, upcoming exams and events, all in one beautifully organized space.",
    gradient: "from-violet-500 to-purple-500",
  },
  {
    icon: ListChecks,
    title: "Smart Tasks",
    description:
      "Capture tasks with priority and category, track completion trends, and let StudySpark surface what matters today.",
    gradient: "from-fuchsia-500 to-pink-500",
  },
  {
    icon: TimerReset,
    title: "Focus TimerReset",
    description:
      "Pomodoro-style focus sessions with subject tagging. Build streaks, log every minute, and watch your hours add up.",
    gradient: "from-rose-500 to-orange-500",
  },
  {
    icon: ChartNoAxesColumn,
    title: "Analytics",
    description:
      "Beautiful charts for weekly study hours, subject performance, task breakdowns and exam progress — insights, not noise.",
    gradient: "from-emerald-500 to-teal-500",
  },
  {
    icon: CalendarRange,
    title: "Calendar",
    description:
      "Plan lectures, deadlines and life events. A clean month view with color-coded subjects keeps everything in reach.",
    gradient: "from-teal-500 to-cyan-500",
  },
  {
    icon: School,
    title: "Exam Tracker",
    description:
      "Countdown to every exam with preparation progress. Never lose track of what's coming or how ready you are.",
    gradient: "from-amber-500 to-yellow-500",
  },
  {
    icon: BookMarked,
    title: "Revision Plan",
    description:
      "Build a clear exam revision roadmap with topics, priorities, progress states, and focused next steps for each subject.",
    gradient: "from-cyan-500 to-blue-500",
  },
  {
    icon: Type,
    title: "Speed Typing",
    description:
      "Practice typing with timed challenges, WPM tracking, accuracy feedback, realistic key sounds, and total-score leaderboards.",
    gradient: "from-violet-500 to-cyan-500",
  },
  {
    icon: AudioLines,
    title: "Study Radio",
    description:
      "Integrated Lofi & study music player. Stream ambient sounds or load your favorite YouTube playlist right from your dashboard.",
    gradient: "from-sky-500 to-indigo-500",
  },
  {
    icon: SquareFunction,
    title: "Student Toolbox",
    description:
      "Quick access to essential student calculators: CGPA/GPA estimator, Age calculator, Unit converter, and Percentage tool.",
    gradient: "from-pink-500 to-rose-500",
  },
];

export function Features() {
  return (
    <section
      id="features"
      className="relative scroll-mt-24 px-4 py-16 sm:py-20"
      aria-label="Features"
    >
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          eyebrow="Features"
          title="Everything you need to"
          highlight="study smarter"
          description="Ten tightly integrated tools that replace the dozen apps you're juggling today. No setup, no clutter — just clarity."
        />

        <StaggerContainer className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <StaggerItem key={feature.title}>
              <GlassCard hover className="group relative h-full overflow-hidden p-5 sm:p-6">
                <div className="relative flex flex-col gap-4">
                  <m.div
                    
                    transition={{ type: "spring", stiffness: 350, damping: 15 }}
                    className={`flex size-10 items-center justify-center rounded-xl border border-current/10 ${sectionIconStyle(feature.gradient)}`}
                  >
                    <feature.icon className="size-5" strokeWidth={1.6} />
                  </m.div>
                  <div>
                    <h3 className="text-lg font-semibold tracking-[-0.035em]">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </div>
                </div>
              </GlassCard>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  );
}

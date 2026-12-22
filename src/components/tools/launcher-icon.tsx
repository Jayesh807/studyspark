import type { ReactNode, SVGProps } from "react";

// Small line illustrations for the dashboard launch cards.
const drawings = {
  quiz: <><path d="M6 3h12v18H6zM9 7h6M9 11l1.5 1.5L14 9M9 16h6" /></>,
  doubt: <><path d="M4 5h12v10H9l-4 3v-3H4zM16 9h4v10h-3l-3 2v-4" /><path d="M8 9c0-2 4-2 4 0 0 1-2 1-2 3" /></>,
  text: <><path d="M5 3h10l4 4v14H5zM15 3v5h4M8 11h8M8 15h5M8 18h3" /></>,
  notes: <><path d="M4 4h16v16H4zM7 8h10M12 8v8M9 16h6M7 11h2M15 11h2" /></>,
  resume: <><path d="M5 3h14v18H5zM8 15h8M8 18h5" /><circle cx="10" cy="8" r="2" /><path d="M7.5 13c0-4 5-4 5 0M15 8h2M15 11h2" /></>,
  image: <><path d="M3 5h14v13H3zM7 18v3h14V9h-4M3 15l4-4 3 3 3-5 4 5" /><circle cx="7" cy="9" r="1" /></>,
  compress: <><path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M4 4l5 5M15 9l5-5M20 20l-5-5M9 15l-5 5" /></>,
  passport: <><path d="M3 5h18v14H3zM6 17c0-4 6-4 6 0M15 10h3M15 14h3" /><circle cx="9" cy="10" r="2.5" /></>,
  qr: <><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v3M14 20h3M20 20h1" /></>,
  exam: <><path d="M4 3h12v9M4 3v18h10M7 7h6M7 11h4M14 17l5-5 3 3-5 5-4 1z" /></>,
  pdf: <><path d="M3 7h12v14H3zM7 4h12v14M11 2h10v13M6 11h6M6 15h6M6 18h4" /></>,
  grades: <><path d="M3 20h18M5 17v-5h3v5M11 17V8h3v9M17 17V4h3v13M4 8l7-4 4 1" /></>,
} satisfies Record<string, ReactNode>;

export function LauncherIcon({ name, ...props }: SVGProps<SVGSVGElement> & { name: keyof typeof drawings }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {drawings[name]}
    </svg>
  );
}

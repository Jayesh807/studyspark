const tones: Record<string, string> = {
  violet: "text-violet-600 dark:text-violet-300 bg-violet-500/10",
  fuchsia: "text-fuchsia-700 dark:text-fuchsia-300 bg-fuchsia-500/10",
  emerald: "text-emerald-700 dark:text-emerald-300 bg-emerald-500/10",
  amber: "text-amber-700 dark:text-amber-300 bg-amber-500/10",
  cyan: "text-cyan-700 dark:text-cyan-300 bg-cyan-500/10",
  blue: "text-blue-600 dark:text-blue-300 bg-blue-500/10",
  rose: "text-rose-600 dark:text-rose-300 bg-rose-500/10",
};

export function sectionIconStyle(gradient: string) {
  const tone = /from-(\w+)-/.exec(gradient)?.[1] ?? "violet";
  return tones[tone] ?? tones.violet;
}

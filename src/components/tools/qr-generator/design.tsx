import { AlertTriangle, Palette, RotateCcw } from "lucide-react";
import { contrastWarning, type ModuleShape, type createPattern } from "@/lib/tools/qr-code";

export interface Design {
  foreground: string;
  background: string;
  gradient: "Solid" | "Diagonal" | "Vertical" | "Horizontal";
  end: string;
  shape: ModuleShape;
  corners: "Square" | "Soft" | "Round";
  marker: string;
  logoSize: number;
}

export const classic: Design = {
  foreground: "#14162b", background: "#ffffff", gradient: "Solid", end: "#4338ca",
  shape: "Square", corners: "Square", marker: "", logoSize: 16,
};

const themes: Record<string, Design> = {
  Classic: classic,
  Ocean: { ...classic, foreground: "#123c81", end: "#006968", gradient: "Diagonal", corners: "Soft", shape: "Rounded" },
  Berry: { ...classic, foreground: "#681378", end: "#a11748", gradient: "Vertical", corners: "Round", shape: "Dots" },
  Forest: { ...classic, foreground: "#14532d", background: "#f0fdf4", corners: "Soft", shape: "Rounded" },
  Sunset: { ...classic, foreground: "#9a3412", end: "#831843", background: "#fffbeb", gradient: "Horizontal", corners: "Round" },
};

export function Artwork({ design, pattern, logo }: {
  design: Design; pattern: ReturnType<typeof createPattern>; logo: string;
}) {
  const { gradient, foreground, background, end, corners, marker, logoSize } = design;
  const { size, pad, extent } = pattern;
  const paint = gradient === "Solid" ? foreground : "url(#qr-ink)";
  const radius = corners === "Round" ? 2.25 : corners === "Soft" ? 1.25 : 0;
  const far = pad + size - 7;
  return (
    <>
      {gradient !== "Solid" && (
        <defs>
          <linearGradient id="qr-ink" gradientUnits="userSpaceOnUse" x1={pad} y1={pad}
            x2={gradient === "Vertical" ? pad : size + pad} y2={gradient === "Horizontal" ? pad : size + pad}>
            <stop stopColor={foreground} /><stop offset="100%" stopColor={end} />
          </linearGradient>
        </defs>
      )}
      <rect width="100%" height="100%" fill={background} />
      <path fill={paint} d={pattern.path} shapeRendering="crispEdges" />
      {pattern.accents && <path fill={paint} d={pattern.accents} />}
      {/* Preserve the standard seven-module finder footprint and 1:1:3:1:1 center line. */}
      {(radius > 0 || marker) && [[pad, pad], [far, pad], [pad, far]].map(([x, y]) => (
        <g key={x + "-" + y} fill={marker || paint} shapeRendering={radius ? "auto" : "crispEdges"}>
          <rect x={x} y={y} width="7" height="7" fill={background} shapeRendering="crispEdges" />
          <rect x={x} y={y} width="7" height="7" rx={radius} />
          <rect x={x + 1} y={y + 1} width="5" height="5" rx={Math.max(0, radius - 0.8)} fill={background} />
          <rect x={x + 2} y={y + 2} width="3" height="3" rx={radius * 0.6} />
        </g>
      ))}
      {logo && <g transform={`translate(${extent / 2} ${extent / 2}) scale(${size / 100})`}>
        <rect x={-logoSize / 2 - 1.5} y={-logoSize / 2 - 1.5} width={logoSize + 3} height={logoSize + 3} rx="2" fill={background} />
        <image href={logo} x={-logoSize / 2} y={-logoSize / 2} width={logoSize} height={logoSize} />
      </g>}
    </>
  );
}

function Color({ title, value, change }: { title: string; value: string; change: (v: string) => void }) {
  return (
    <label className="block min-w-0 text-xs font-medium">{title}
      <span className="relative mt-1.5 flex items-center gap-2 rounded-xl border border-border p-2.5 font-mono focus-within:ring-2 focus-within:ring-indigo-500">
        <span className="size-6 shrink-0 rounded-md border border-black/15" style={{ background: value }} />
        <span aria-hidden>{value.toUpperCase()}</span>
        <input type="color" aria-label={title} value={value} onChange={e => change(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </span>
    </label>
  );
}

export function DesignControls({ design, change, reset }: {
  design: Design; change: (patch: Partial<Design>) => void; reset: () => void;
}) {
  const { foreground, background, end, gradient, marker } = design;
  const contrast = contrastWarning(foreground, background) ||
    (gradient !== "Solid" && contrastWarning(end, background)) ||
    (marker && contrastWarning(marker, background));
  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold"><Palette size={17} className="text-indigo-500" /> Customize</h2>
        <button className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground" onClick={reset}>
          <RotateCcw size={14} />Reset style
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(themes).map(([title, theme]) => (
          <button key={title} className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-2 text-xs font-medium transition hover:border-indigo-500"
            onClick={() => change({ ...theme, logoSize: design.logoSize })}>
            <span className="size-4 rounded-full" style={{ background: theme.gradient === "Solid" ? theme.foreground :
              `linear-gradient(135deg, ${theme.foreground}, ${theme.end})` }} />{title}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs font-medium sm:grid-cols-3">
        {([
          ["shape", "Pattern", ["Square", "Rounded", "Dots"]],
          ["corners", "Corners", ["Square", "Soft", "Round"]],
          ["gradient", "Fill", ["Solid", "Diagonal", "Vertical", "Horizontal"]],
        ] as const).map(([key, title, options]) => (
          <label key={key}>{title}
            <select value={design[key]} onChange={e => change({ [key]: e.target.value })}
              className="mt-1.5 block w-full rounded-xl border border-border bg-card px-2 py-3">
              {options.map(option => <option key={option}>{option}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Color title="Foreground" value={foreground} change={v => change({ foreground: v })} />
        <Color title="Background" value={background} change={v => change({ background: v })} />
        {gradient !== "Solid" && <Color title="Gradient end" value={end} change={v => change({ end: v })} />}
        {marker && <Color title="Corner color" value={marker} change={v => change({ marker: v })} />}
      </div>
      <label className="flex items-center gap-2 text-xs font-medium">
        <input type="checkbox" className="size-4 accent-indigo-600" checked={!!marker}
          onChange={e => change({ marker: e.target.checked ? foreground : "" })} />Separate corner color
      </label>
      {contrast && <p role="status" className="flex gap-2 rounded-xl bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
        <AlertTriangle size={16} className="shrink-0" />{contrast}
      </p>}
    </>
  );
}

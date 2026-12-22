"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Camera, Download, Loader2, Move, Printer, RotateCcw, ShieldCheck, UploadCloud, WandSparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { downloadBlob } from "@/lib/tools/image-converter";
import { loadCompressorImage } from "@/lib/tools/image-compressor";
import type { BackgroundJob, BackgroundUpdate } from "./passport-background.worker";
import { type BrushStroke, centered, makeSheet, PHOTO_SIZES, placement, renderPhoto, SHEETS, sheetLayout } from "@/lib/tools/passport-photo";
import { exportPhoto, type PhotoFormat } from "@/lib/tools/passport-export";

const panel = "rounded-3xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-4";
const button = "inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-50";
const primary = "dashboard-action bg-violet-600 hover:bg-violet-500 border-transparent text-white";
const field = "min-w-0 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white [color-scheme:dark]";
const label = "text-xs font-semibold text-slate-200";

function Slider({ title, value, min, max, step = 1, change }: {
  title: string; value: number; min: number; max: number; step?: number; change: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className={cn(label, "flex justify-between")}>{title}
        <span className="text-violet-300">{step === 1 ? value : value.toFixed(2) + "×"}</span>
      </span>
      <input type="range" aria-label={title} className="block w-full accent-violet-400" min={min} max={max}
        step={step} value={value} onChange={e => change(Number(e.target.value))} />
    </label>
  );
}

export function PassportPhotoStudio() {
  const input = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<{ id: number; file: Blob; bitmap: ImageBitmap }>();
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const sequence = useRef(0);
  useEffect(() => () => { sequence.current++; }, []);
  useEffect(() => () => image?.bitmap.close(), [image]);

  async function open(files: FileList) {
    const file = files[0];
    if (!file) return;
    const id = ++sequence.current;
    setError("");
    setLoading(true);
    try {
      if (files.length > 1) throw new Error("Choose one photo at a time.");
      const item = await loadCompressorImage(file);
      URL.revokeObjectURL(item.previewUrl);
      const bitmap = await createImageBitmap(file);
      if (sequence.current !== id) return bitmap.close();
      setImage({ id, file: file.slice(0, file.size, item.mimeType), bitmap });
    } catch (err) {
      if (sequence.current === id) setError(err instanceof Error ? err.message : "Cannot open this photo.");
    } finally {
      if (sequence.current === id) setLoading(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl space-y-4 pb-10 text-slate-100"
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={e => { e.preventDefault(); e.stopPropagation(); setDragging(false); void open(e.dataTransfer.files); }}>
      <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onChange={e => { if (e.target.files) void open(e.target.files); e.target.value = ""; }} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-2xl">
          <h1 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
            <Camera className="shrink-0 text-violet-400" /> Free Passport Photo Maker
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-300">Create Indian passport, PAN &amp; exam-form photos (3.5×4.5 cm) with white background and printable A4/4×6 sheets — 100% private in your browser.</p>
        </div>
        {image && <div className="flex gap-2">
          <button className={button} onClick={() => input.current?.click()}>Change photo</button>
          <button className={button} onClick={() => { sequence.current++; setLoading(false); setImage(undefined); setError(""); }}>Clear</button>
        </div>}
      </header>
      {error && <p role="alert" className="break-all text-sm text-rose-300">{error}</p>}
      {loading && <p role="status">Opening photo…</p>}
      <div className={cn("rounded-3xl", dragging && "ring-2 ring-violet-400")}>
        {!image ? (
          <button className="flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-violet-400/40 bg-violet-500/5 px-5 py-16 hover:bg-violet-500/10"
            onClick={() => input.current?.click()}>
            <UploadCloud className="mb-2 h-12 w-12 text-violet-400" />
            <span className="text-lg font-bold">Drop a portrait here</span>
            <span className="text-sm text-slate-300">JPG, PNG or WEBP · Up to 20 MB and 32 megapixels</span>
            <span className={cn(button, primary, "mt-2 px-6")}>Choose photo</span>
          </button>
        ) : <Editor key={image.id} original={image.bitmap} file={image.file} />}
      </div>
      <p className="flex items-center justify-center gap-2 text-xs text-slate-400">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        Your photo and edits stay in this browser. Nothing is uploaded.
      </p>
    </section>
  );
}

function Editor({ original, file }: { original: ImageBitmap; file: Blob }) {
  const preview = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; crop: typeof centered } | null>(null);
  const [preset, setPreset] = useState(0);
  const frame = PHOTO_SIZES[preset];
  const [crop, setCrop] = useState(centered);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [color, setColor] = useState("#FFFFFF");
  const validColor = /^#[0-9a-f]{6}$/i.test(color);
  const background = validColor ? color : "#FFFFFF";
  const [cutout, setCutout] = useState<ImageBitmap>();
  const [mode, setMode] = useState<"original" | "ai" | "plain">("original");
  const [tool, setTool] = useState<"Move" | BrushStroke["action"]>("Move");
  const [brushSize, setBrushSize] = useState(22);
  const [strokes, setStrokes] = useState<BrushStroke[]>([]);
  const brushing = mode === "ai" && tool !== "Move";
  const [tolerance, setTolerance] = useState(35);
  const [progress, setProgress] = useState("");
  const [stampOn, setStampOn] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [format, setFormat] = useState<PhotoFormat>("jpg");
  const [target, setTarget] = useState("");
  const [output, setOutput] = useState("single");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const alive = useRef(true);
  const activeWorker = useRef<Worker | null>(null);
  const image = mode === "ai" && cutout ? cutout : original;
  const stamp = stampOn ? [name.trim(), date.split("-").reverse().join("-")].filter(Boolean).join("   ") : "";
  const paper = SHEETS.find(p => p.name === output);
  const firstTile = paper && sheetLayout(frame, paper)[0];
  const borderless = firstTile && Math.min(firstTile.x, firstTile.y) < 36;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      activeWorker.current?.terminate();
      activeWorker.current = null;
    };
  }, []);
  useEffect(() => () => cutout?.close(), [cutout]);
  useEffect(() => {
    renderPhoto(preview.current!, image, { crop, background, plain: mode === "plain", tolerance, brightness, contrast, stamp,
      edits: mode === "ai" ? { original, strokes } : undefined });
  }, [image, frame, crop, background, mode, tolerance, brightness, contrast, stamp, original, strokes]);

  function paint(e: PointerEvent<HTMLCanvasElement>, begin: boolean) {
    if (tool === "Move") return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const rect = placement(image, frame, crop);
    const point = {
      x: 0.5 + ((e.clientX - bounds.left) / bounds.width * frame.width - frame.width / 2 - rect.x) / rect.width,
      y: 0.5 + ((e.clientY - bounds.top) / bounds.height * frame.height - frame.height / 2 - rect.y) / rect.height,
    };
    const diameter = brushSize / rect.width;
    setStrokes(previous => {
      const last = previous[previous.length - 1];
      if (begin || !last) return [...previous, { action: tool, diameter, points: [point] }];
      return [...previous.slice(0, -1), { ...last, points: [...last.points, point] }];
    });
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start || start.id !== e.pointerId || saving) return;
    if (brushing) return paint(e, false);
    const ratio = frame.width / e.currentTarget.getBoundingClientRect().width;
    setCrop(placement(image, frame, {
      zoom: start.crop.zoom,
      x: start.crop.x + (e.clientX - start.x) * ratio,
      y: start.crop.y + (e.clientY - start.y) * ratio,
    }));
  }

  function cancelRemoval() {
    activeWorker.current?.terminate();
    activeWorker.current = null;
    setProgress("");
  }

  function remove() {
    setTool("Move");
    if (cutout) return setMode("ai");
    if (activeWorker.current) return;
    setProgress("Preparing photo…");
    setError("");
    function fail() {
      cancelRemoval();
      setError("Couldn’t isolate the subject. Check your connection, center your face and retry, or try the plain backdrop option.");
    }
    try {
      const worker = new Worker(new URL("./passport-background.worker.ts", import.meta.url), { type: "module" });
      activeWorker.current = worker;
      worker.onerror = worker.onmessageerror = () => {
        if (activeWorker.current === worker) fail();
      };
      worker.onmessage = ({ data }: MessageEvent<BackgroundUpdate>) => {
        if (activeWorker.current !== worker) {
          if (data.type === "done") data.bitmap.close();
          return;
        }
        if (data.type === "progress") return setProgress(data.message);
        if (data.type === "error") return fail();
        cancelRemoval();
        setCutout(data.bitmap);
        setMode("ai");
      };
      const rect = placement(original, frame, crop);
      const focus = {
        x: 0.5 - rect.x / rect.width,
        y: 0.5 - (rect.y + frame.height * 0.1) / rect.height,
        width: frame.width / rect.width,
        height: frame.height / rect.height,
      };
      worker.postMessage({ file, width: original.width, height: original.height, focus } satisfies BackgroundJob);
    } catch {
      fail();
    }
  }

  async function save() {
    const photo = preview.current!;
    setError("");
    setSaving(true);
    try {
      const kb = !paper && target ? Number(target) : undefined;
      if (kb !== undefined && (!Number.isInteger(kb) || kb < 1)) throw new Error("Enter a positive whole number of KB.");
      const canvas = paper ? makeSheet(photo, paper) : photo;
      const ext = paper ? "jpg" : format;
      const blob = await exportPhoto(canvas, ext, kb);
      if (alive.current) downloadBlob(blob, "passport-" + canvas.width + "x" + canvas.height + "." + ext);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export the photo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <fieldset disabled={!!saving} className="grid min-w-0 items-start gap-4 md:grid-cols-[1.1fr_1fr]">
      <div className={cn(panel, "min-w-0 md:sticky md:top-4")}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Photo preview</h2>
          <button className={button} onClick={() => setCrop(centered)}><RotateCcw size={14} /> Reset crop</button>
        </div>
        <div className="flex justify-center rounded-2xl bg-slate-950/70 p-4">
          <canvas ref={preview} width={frame.width} height={frame.height}
            aria-label={brushing ? tool + " on the photo" : "Cropped photo. Drag or use arrow keys to reposition."} tabIndex={0}
            className={cn("block h-auto max-h-[45vh] max-w-full touch-none self-center shadow-lg outline-violet-400",
              brushing ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing")}
            onPointerDown={e => {
              if (!e.isPrimary || saving) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, crop };
              if (brushing) paint(e, true);
            }}
            onPointerMove={move}
            onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={e => {
              if (!e.key.startsWith("Arrow") || saving) return;
              e.preventDefault();
              const x = crop.x + (e.key === "ArrowLeft" ? -5 : e.key === "ArrowRight" ? 5 : 0);
              const y = crop.y + (e.key === "ArrowUp" ? -5 : e.key === "ArrowDown" ? 5 : 0);
              setCrop(placement(image, frame, { ...crop, x, y }));
            }} />
        </div>
        <p className="flex items-center justify-center gap-2 text-xs text-slate-300">{brushing ? "Drag to " + tool.toLowerCase() : <><Move size={14} /> Drag to position</>} · {frame.width}×{frame.height} px · 300 DPI</p>
        {mode === "ai" && (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-1" role="group" aria-label="Touch up background">
              {(["Move", "Erase", "Restore"] as const).map(action => (
                <button key={action} aria-pressed={tool === action} onClick={() => setTool(action)}
                  className={cn(button, "px-1", tool === action && "border-violet-400 bg-violet-500/20")}>
                  {action}
                </button>
              ))}
              <button className={cn(button, "px-1")} disabled={!strokes.length}
                onClick={() => setStrokes(previous => previous.slice(0, -1))}>Undo</button>
            </div>
            {brushing && <Slider title="Brush size" min={2} max={100} value={brushSize} change={setBrushSize} />}
            <p className="text-xs text-slate-400">Erase leftover objects or restore details from the original. Switch to Move to reframe.</p>
          </div>
        )}
        <Slider title="Zoom" value={crop.zoom} min={1} max={5} step={0.01}
          change={zoom => setCrop(placement(image, frame, { zoom, x: crop.x * zoom / crop.zoom, y: crop.y * zoom / crop.zoom }))} />
        <label className={label}>Photo size
          <select className={cn(field, "mt-2")} value={preset}
            onChange={e => { setPreset(Number(e.target.value)); setCrop(centered); }}>
            {PHOTO_SIZES.map((size, i) => <option key={size.name} value={i}>{size.name} · {size.size}</option>)}
          </select>
        </label>
      </div>
      <div className="min-w-0 space-y-4">
        <div className={panel}>
          <h2 className="text-sm font-bold">Background</h2>
          <div className="flex flex-wrap gap-2">
            {["#FFFFFF", "#E3F2FD"].map((hex, i) =>
              <button key={hex} className={cn(button, color.toUpperCase() === hex && "border-violet-400")}
                aria-pressed={color.toUpperCase() === hex} onClick={() => setColor(hex)}>
                <span className="h-4 w-4 rounded-full" style={{ background: hex }} />{i ? "Light Blue" : "White"}
              </button>)}
            <div className="flex items-center gap-2">
              <input type="color" aria-label="Pick background color" className="h-8 w-8 bg-transparent" value={background} onChange={e => setColor(e.target.value)} />
              <input className={cn(field, "w-24 font-mono")} value={color} maxLength={7} aria-label="Custom hex color"
                aria-invalid={!validColor} onChange={e => setColor(e.target.value)} />
            </div>
          </div>
          {!validColor && <p className="text-xs text-amber-300">Use six hex digits after #, for example #FFFFFF.</p>}
          <p className="text-xs leading-relaxed text-slate-400">Center your face before removing the background. The detailed AI model downloads on first use (about 80 MB).</p>
          <div className="flex items-center gap-2">
            <button className={cn(button, "min-w-0 flex-1 border-violet-400/40 bg-violet-400/10 text-violet-200 disabled:opacity-100")}
              disabled={!!progress || mode === "ai"} onClick={remove}>
              {progress ? <Loader2 className="shrink-0 animate-spin" size={16} /> : <WandSparkles size={16} />}
              <span role="status">{progress || (mode === "ai" ? "Background removed" : "Remove Background")}</span>
            </button>
            {progress && <button className={button} onClick={cancelRemoval}>Cancel</button>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className={cn(button, mode === "plain" && "border-violet-400")} aria-pressed={mode === "plain"}
              disabled={!!progress} onClick={() => { setMode("plain"); setError(""); }}>Plain backdrop · offline</button>
            <button className={button} disabled={!!progress} onClick={() => { setMode("original"); setError(""); }}>Restore original</button>
          </div>
          {mode === "plain" && <>
            <p className="text-xs text-slate-400">Samples the two upper corners. Keep the subject away from them.</p>
            <Slider title="Color tolerance" min={0} max={120} value={tolerance} change={setTolerance} />
          </>}
          <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
            <Slider title="Brightness" min={50} max={150} value={brightness} change={setBrightness} />
            <Slider title="Contrast" min={50} max={150} value={contrast} change={setContrast} />
          </div>
          <label className={cn(label, "flex items-center gap-2")}>
            <input type="checkbox" checked={stampOn} className="accent-violet-500" onChange={e => setStampOn(e.target.checked)} />
            Add name and date strip for exam forms
          </label>
          {stampOn && <div className="grid gap-2 sm:grid-cols-2">
            <input className={field} placeholder="Full name" aria-label="Full name" maxLength={48} value={name} onChange={e => setName(e.target.value)} />
            <input className={field} type="date" aria-label="Photo date" value={date} onChange={e => setDate(e.target.value)} />
          </div>}
        </div>
        <div className={panel}>
          <label className="block text-sm font-bold">
            Download options
            <select className={cn(field, "mt-2 font-normal")} value={output}
              onChange={e => { setOutput(e.target.value); setError(""); }}>
              <option value="single">Single photo · {frame.width}×{frame.height} px</option>
              {SHEETS.map(p => <option key={p.name} value={p.name}>{p.name} · {sheetLayout(frame, p).length} copies</option>)}
            </select>
          </label>
          {paper ? (
            <p className="text-xs leading-relaxed text-slate-400">
              {paper.width}×{paper.height} px JPG. Print at actual size (100%){borderless ? " with borderless printing" : ""} and trim along the lines.
            </p>
          ) : (
            <>
              <div className="flex gap-2">
                <select className={cn(field, "w-24")} aria-label="File format" value={format}
                  onChange={e => { setFormat(e.target.value as PhotoFormat); setError(""); }}>
                  <option value="jpg">JPG</option><option value="png">PNG</option>
                </select>
                <input className={field} type="number" min={1} placeholder="Max KB (optional)" aria-label="Maximum KB" value={target}
                  onChange={e => { setTarget(e.target.value); setError(""); }} />
              </div>
              {format === "png" && target && <p className="text-xs text-slate-400">A PNG size limit can reduce the number of colors.</p>}
            </>
          )}
          <button disabled={!!progress || !validColor} className={cn(button, primary, "w-full")} onClick={save}>
            {paper ? <Printer size={16} /> : <Download size={16} />}
            {saving ? "Preparing…" : paper ? "Download sheet" : "Download single photo"}
          </button>
        </div>
        {error && <p role="alert" className="rounded-xl bg-rose-400/10 p-3 text-sm text-rose-200">{error}</p>}
      </div>
    </fieldset>
  );
}

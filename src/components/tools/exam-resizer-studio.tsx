"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Camera, Download, ExternalLink, FilePenLine, Loader2, RotateCcw, ShieldCheck, Signature, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";
import { loadCompressorImage } from "@/lib/tools/image-compressor";
import { downloadBlob, formatFileSize } from "@/lib/tools/image-converter";
import {
  drawExamImage, exams, includeMinimum, initialCrop, layout, prepareJpeg, validateLimits,
  type DocumentKind, type Limits,
} from "@/lib/tools/exam-resizer";

const panel = "min-w-0 space-y-4 rounded-3xl border border-white/10 bg-slate-900/70 p-4 sm:p-5";
const button = "inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-50";
const selected = "border-amber-400/60 bg-amber-400/15 text-amber-200 hover:bg-amber-400/20";
const field = "block w-full min-w-0 rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-400";
const hint = "text-xs leading-relaxed text-slate-400";
const kinds = ["photo", "signature"] as const;
type Source = { bitmap: ImageBitmap; size: number; name: string };

export function ExamResizerStudio() {
  const [index, setIndex] = useState(0);
  const [kind, setKind] = useState<DocumentKind>("photo");
  const exam = exams[index];
  return (
    <section className="mx-auto w-full max-w-5xl space-y-4 pb-10 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
            <FilePenLine className="shrink-0 text-amber-400" /> Exam Form Photo &amp; Signature Resizer
          </h1>
          <p className="mt-1 text-sm text-slate-300">Prepare separate JPG files for your application. Set the dimensions and KB range before downloading.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-300">
          <ShieldCheck size={15} /> On this device · No uploads
        </span>
      </header>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-60 text-xs font-semibold">Application
          <select className={cn(field, "mt-1.5")} value={index} onChange={e => setIndex(Number(e.target.value))}>
            {exams.map((entry, i) => <option key={entry.name} value={i}>{entry.name}</option>)}
          </select>
        </label>
        <div className="grid flex-1 basis-60 grid-cols-2 gap-2">
          {kinds.map(key => (
            <button key={key} aria-pressed={kind === key} className={cn(button, "capitalize", kind === key && selected)}
              onClick={() => setKind(key)}>
              {key === "photo" ? <Camera size={16} /> : <Signature size={16} />}{key}
            </button>
          ))}
        </div>
      </div>
      {exam.source && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-400/5 p-3 text-xs text-amber-100">
        <span>Pixel sizes are suggestions. Confirm the current rules on your form before submitting.</span>
        <a className="inline-flex items-center gap-1 underline" href={exam.source} target="_blank" rel="noopener noreferrer">
          Official instructions <ExternalLink size={13} />
        </a>
      </div>}
      {kinds.map(key => (
        <div key={key} hidden={kind !== key}>
          <DocumentEditor kind={key} exam={exam} />
        </div>
      ))}
    </section>
  );
}

function DocumentEditor({ kind, exam }: { kind: DocumentKind; exam: typeof exams[number] }) {
  const [source, setSource] = useState<Source>();
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useRef(0);
  useEffect(() => () => { id.current++; }, []);
  useEffect(() => () => source?.bitmap.close(), [source]);
  const preset = exam[kind];
  const description = kind === "photo" ? exam.photoHint : exam.signatureHint;

  async function open(files: FileList) {
    const file = files[0];
    if (!file) return;
    const token = ++id.current;
    setOpening(true);
    setError("");
    try {
      if (files.length !== 1) throw new Error("Choose one image at a time.");
      const item = await loadCompressorImage(file);
      URL.revokeObjectURL(item.previewUrl);
      const bitmap = await createImageBitmap(file);
      if (id.current !== token) return bitmap.close();
      setSource({ bitmap, size: file.size, name: file.name });
    } catch (err) {
      if (id.current === token) setError(err instanceof Error ? err.message : "Cannot open this image.");
    } finally {
      if (id.current === token) setOpening(false);
    }
  }

  if (!preset) return <p className={panel}>{description} Select Signature above to prepare your scan.</p>;
  return (
    <div className={cn("space-y-3 rounded-3xl", over && "ring-2 ring-amber-400")}
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); e.stopPropagation(); setOver(false); void open(e.dataTransfer.files); }}>
      <input hidden type="file" ref={input} accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onChange={e => { if (e.target.files) void open(e.target.files); e.target.value = ""; }} />
      {error && <p role="alert" className="break-all text-sm text-rose-300">{error}</p>}
      {opening && <p role="status">Opening {kind}…</p>}
      <Workspace key={exam.name} preset={preset} kind={kind} source={source} description={description}
        choose={() => input.current?.click()} clear={() => {
          id.current++; setSource(undefined); setError(""); setOpening(false);
        }} />
    </div>
  );
}

function Workspace({ preset, source, kind, description, choose, clear }: {
  preset: Limits; source?: Source; kind: DocumentKind; description: string; choose: () => void; clear: () => void;
}) {
  const [limits, setLimits] = useState(preset);
  const [position, setPosition] = useState({ source, crop: { ...initialCrop, fit: kind === "signature" } });
  const crop = useMemo(() => position.source === source ? position.crop : { ...initialCrop, fit: kind === "signature" },
    [source, position, kind]);
  const setCrop = (next: typeof initialCrop) => setPosition({ source, crop: next });
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; crop: typeof initialCrop; id: number } | null>(null);
  const validation = validateLimits(limits);
  const job = useMemo(() => source && !validation ? { source, limits, crop } : null, [source, validation, limits, crop]);
  const [outcome, setOutcome] = useState<{ job: typeof job; blob?: Blob; error?: string }>();
  const [padding, setPadding] = useState(false);
  const result = outcome?.job === job ? outcome : undefined;
  const small = result?.blob && result.blob.size < limits.min * 1024;
  const output = useMemo(() => {
    if (!result?.blob || (small && !padding)) return {};
    try {
      return { blob: includeMinimum(result.blob, limits.min, limits.max) };
    } catch {
      return { error: "Allow a wider KB range for this image." };
    }
  }, [result, small, padding, limits]);

  useEffect(() => {
    const target = canvas.current;
    if (!target || !job) return;
    drawExamImage(target, job.source.bitmap, job.limits, job.crop);
    // Redraw immediately during drags, but only encode when editing pauses.
    let stale = false;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await prepareJpeg(target, job.limits);
        if (!stale) setOutcome({ job, blob });
      } catch (err) {
        if (!stale) setOutcome({ job, error: err instanceof Error ? err.message : "Unable to resize the image." });
      }
    }, 180);
    return () => { stale = true; window.clearTimeout(timer); };
  }, [job]);

  function move(e: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!source || !start || start.id !== e.pointerId) return;
    const rect = layout(source.bitmap, limits, start.crop);
    const bounds = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.max(-1, Math.min(1, n));
    const dx = (e.clientX - start.x) / bounds.width * limits.width;
    const dy = (e.clientY - start.y) / bounds.height * limits.height;
    setCrop({ ...crop,
      x: clamp(start.crop.x + 2 * dx / Math.max(1, Math.abs(limits.width - rect.width))),
      y: clamp(start.crop.y + 2 * dy / Math.max(1, Math.abs(limits.height - rect.height))),
    });
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.2fr_1fr]">
      <div className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold capitalize">{kind} preview</h2>
          {source && <div className="flex gap-2">
            <button className={button} onClick={choose}>Change</button>
            <button className={button} onClick={clear}>Clear</button>
          </div>}
        </div>
        {!source ? (
          <button className="flex min-h-64 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-amber-400/35 bg-amber-400/5 p-6 hover:bg-amber-400/10"
            onClick={choose}>
            <UploadCloud className="text-amber-300" size={40} />
            <span className="text-lg font-semibold">Drop your {kind} here</span>
            <span className={hint}>JPG, PNG or WEBP · Up to 20 MB</span>
            <span className={cn(button, selected)}>Choose {kind}</span>
          </button>
        ) : <>
          <div className="flex min-h-48 items-center justify-center rounded-2xl bg-slate-950/80 p-4">
            {job ? <canvas ref={canvas} width={limits.width} height={limits.height}
              aria-label={kind + " crop. Drag to reposition."}
              className="block h-auto max-h-[45vh] max-w-full touch-none cursor-grab active:cursor-grabbing"
              onPointerDown={e => {
                if (!e.isPrimary) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, crop };
              }}
              onPointerMove={move} onLostPointerCapture={() => { drag.current = null; }} />
              : <p className={hint}>Correct the settings to preview your image.</p>}
          </div>
          <p className={cn(hint, "truncate")} title={source.name}>
            Original · {source.bitmap.width} × {source.bitmap.height} px · {formatFileSize(source.size)} · {source.name}
          </p>
          <div className="flex flex-wrap gap-2">
            {[true, false].map(fit => <button key={String(fit)} className={cn(button, crop.fit === fit && selected)}
              aria-pressed={crop.fit === fit} onClick={() => setCrop({ ...initialCrop, fit })}>
              {fit ? "Fit with white margins" : "Crop to fill"}
            </button>)}
            <button className={button} onClick={() => setCrop({ ...initialCrop, fit: kind === "signature" })}>
              <RotateCcw size={14} /> Reset crop
            </button>
          </div>
          <label className="block text-xs font-medium">
            Zoom · {crop.zoom.toFixed(2)}×
            <input type="range" aria-label="Zoom" className="mt-2 block w-full accent-amber-400" min="1" max="5" step="0.01"
              value={crop.zoom} onChange={e => setCrop({ ...crop, zoom: Number(e.target.value) })} />
          </label>
          <p className={hint}>Drag to reposition. Check that nothing important is cut off.</p>
        </>}
      </div>
      <div className={panel}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">JPG settings</h2>
          <button className="text-xs text-amber-300" onClick={() => { setLimits(preset); setPadding(false); }}>Reset settings</button>
        </div>
        <p className={hint}>{description}</p>
        <div className="grid grid-cols-2 gap-3">
          {([["width", "Width (px)"], ["height", "Height (px)"], ["min", "Minimum KB"], ["max", "Maximum KB"]] as const).map(([key, title]) =>
            <label key={key} className="space-y-1.5 text-xs font-medium">
              <span>{title}</span>
              <input type="number" inputMode="numeric" className={field} min={key === "min" ? 0 : 1}
                max={key === "width" || key === "height" ? 4096 : 10240}
                value={Number.isNaN(limits[key]) ? "" : limits[key]}
                onChange={e => { setLimits({ ...limits, [key]: e.target.valueAsNumber }); setPadding(false); }} />
            </label>)}
        </div>
        <p className={hint}>Set minimum to 0 for a maximum only. 1 KB = 1,024 bytes.</p>
        {(validation || result?.error || output.error) && <p role="alert" className="text-xs text-rose-300">
          {validation || result?.error || output.error}
        </p>}
        {job && !result && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16} /> Preparing JPG…</p>}
        {small && result?.blob && <label className="flex items-start gap-2 rounded-xl bg-amber-400/10 p-3 text-xs leading-relaxed text-amber-100">
          <input type="checkbox" className="mt-1 accent-amber-400" checked={padding} onChange={e => setPadding(e.target.checked)} />
          <span>The JPG is {(result.blob.size / 1024).toFixed(2)} KB, below the minimum. Add JPEG metadata to reach {limits.min} KB without changing pixels. This does not increase detail.</span>
        </label>}
        {output.blob && <div role="status" className="space-y-1 rounded-xl bg-emerald-400/10 p-3 text-sm text-emerald-200">
          <p className="font-semibold">{limits.width} × {limits.height} px · {(output.blob.size / 1024).toFixed(2)} KB</p>
          <p className="text-xs">Within your selected size range</p>
        </div>}
        <button className={cn(button, "dashboard-action w-full bg-amber-400 text-slate-950 hover:bg-amber-300")} disabled={!output.blob}
          onClick={() => output.blob && downloadBlob(output.blob, kind + ".jpg")}>
          <Download size={16} /> Download {kind}.jpg
        </button>
      </div>
    </div>
  );
}

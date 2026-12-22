"use client";

import { useMemo, useRef, useState } from "react";
import { useTextDraft } from "@/hooks/use-text-draft";
import { Copy, Download, ImagePlus, Printer, QrCode, ScanLine, ShieldCheck, X } from "lucide-react";
import { buildPayload, createPattern, initialFields, type Level, type QrKind } from "@/lib/tools/qr-code";
import { Artwork, classic, DesignControls } from "./design";
import { Inputs } from "./inputs";
import { asPng, asSvg, download, loadLogo } from "./export";
import "./print.css";

const panel = "min-w-0 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6";
const action = "inline-flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-3 text-sm font-semibold transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50";
const warning = "flex gap-2 rounded-xl bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200";

export function QrGeneratorStudio() {
  return (
    <section className="dark mx-auto w-full max-w-5xl space-y-4 pb-10 text-slate-100 print:pb-0">
      <header className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="max-w-2xl">
          <h1 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
            <QrCode className="shrink-0 text-indigo-400" /> Free QR Code Generator
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-300">
            Create instant scannable QR codes for UPI payments, links, text, and WhatsApp — 100% free and private in your browser.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
          <ShieldCheck size={15} /> Private · No uploads
        </span>
      </header>
      <QrGenerator />
    </section>
  );
}

function QrGenerator() {
  const [kind, setKind] = useState<QrKind>("upi");
  const [text, saveText] = useTextDraft("qr-text");
  const [message, saveMessage] = useTextDraft("qr-message");
  const [details, setDetails] = useState(initialFields);
  const fields = useMemo(() => ({ ...details, text, message }), [details, text, message]);
  const [design, setDesign] = useState(classic);
  const [level, setLevel] = useState<Level>("M");
  const [margin, setMargin] = useState(true);
  const [logo, setLogo] = useState("");
  const [loadingLogo, setLoadingLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const preview = useRef<SVGSVGElement>(null);
  const effectiveLevel = logo ? "H" : level;
  const result = useMemo(() => {
    try {
      const payload = buildPayload(kind, fields);
      if (!payload.value) return { error: payload.error };
      return { pattern: createPattern(payload.value, effectiveLevel, margin, design.shape) };
    } catch {
      return { error: "Couldn’t encode this content. Try shorter text or lower error correction." };
    }
  }, [kind, fields, effectiveLevel, margin, design.shape]);
  const { pattern, error } = result;
  const printable = kind === "upi";
  const disabled = !pattern || busy || loadingLogo;

  async function chooseLogo(file: File) {
    setLoadingLogo(true);
    setLogoError("");
    try {
      setLogo(await loadLogo(file));
    } catch {
      setLogoError("Choose a readable JPG, PNG or WEBP up to 5 MB.");
    } finally {
      setLoadingLogo(false);
    }
  }

  async function save(type: "png" | "svg" | "copy") {
    if (disabled || !preview.current) return;
    setNotice("");
    setBusy(true);
    try {
      const svg = asSvg(preview.current);
      if (type === "copy") {
        // Start the clipboard write within the user gesture, including on Safari.
        if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error();
        await navigator.clipboard.write([new ClipboardItem({ "image/png": asPng(svg) })]);
        setNotice("QR image copied.");
      } else {
        download(type === "svg" ? svg : await asPng(svg), "studysparks-" + kind + "." + type);
      }
    } catch {
      setNotice(type === "copy" ? "Copy unavailable. Allow clipboard access or download the PNG." : "Could not export the image. Try another format.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.12fr_1fr] lg:gap-7 print:block" onChangeCapture={() => setNotice("")}>
      <section className={panel + " print:hidden"} aria-label="QR details">
        <Inputs kind={kind} fields={fields} select={next => { setKind(next); setNotice(""); }}
          update={({ text, message, ...values }) => {
            if (text !== undefined) saveText(text);
            if (message !== undefined) saveMessage(message);
            if (Object.keys(values).length) setDetails(old => ({ ...old, ...values }));
          }} />
        {error && <p role="status" className="mt-4 rounded-xl bg-muted px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">{error}</p>}
        <div className="mt-6 flex items-start gap-2 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
          <ScanLine className="mt-0.5 shrink-0 text-indigo-500" size={16} />
          Your code updates as you type. Details and logos stay in this browser tab.
        </div>
      </section>

      <section aria-label="QR preview and customization"
        className={panel + " space-y-4 lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1 lg:row-span-2 print:static print:border-0 print:bg-transparent print:p-0 print:shadow-none"}>
        <div className="flex items-center justify-between print:hidden">
          <h2 className="font-semibold">Live preview</h2>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            {pattern ? "1024 × 1024 px" : "Waiting for details"}
          </span>
        </div>
        <div id={printable && pattern ? "qr-print-card" : undefined}
          className="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/60 p-4 text-center print:border-2 print:border-black print:p-7">
          {printable && pattern && (
            <div className="mb-4 hidden max-w-full print:block">
              <p className="text-sm font-semibold uppercase tracking-wider">Scan to pay</p>
              <h2 className="mt-2 break-all text-xl font-bold">{fields.name}</h2>
              <p className="mt-1 break-all">{fields.upi} {fields.amount && " · ₹" + fields.amount}</p>
            </div>
          )}
          {pattern ? (
            <svg ref={preview} width="1024" height="1024" viewBox={`0 0 ${pattern.extent} ${pattern.extent}`}
              className="aspect-square h-auto w-full max-w-[min(16rem,31vh)] shadow-sm motion-safe:animate-in motion-safe:fade-in" role="img" aria-label="Generated QR code">
              <Artwork design={design} pattern={pattern} logo={logo} />
            </svg>
          ) : (
            <div className="flex aspect-square w-full max-w-[min(16rem,31vh)] items-center justify-center rounded-2xl border-2 border-dashed border-indigo-400/35 bg-card">
              <QrCode className="size-1/2 text-indigo-400/40" strokeWidth={1.25} aria-hidden />
            </div>
          )}
          {printable && pattern && <p className="mt-4 hidden text-sm print:block">
            Scan with a UPI app and confirm the recipient before paying.
          </p>}
        </div>
        <div className="space-y-4 print:hidden">
          <div className="grid grid-cols-2 gap-2">
            <button aria-label="Download PNG" className={action + " border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700"} disabled={disabled} onClick={() => save("png")}><Download size={16} /> PNG</button>
            <button aria-label="Download SVG" className={action} disabled={disabled} onClick={() => save("svg")}><Download size={16} /> SVG</button>
            <button className={action + (printable ? "" : " col-span-2")} disabled={disabled} onClick={() => save("copy")}><Copy size={16} /> Copy image</button>
            {printable && <button className={action} disabled={disabled} onClick={() => window.print()}><Printer size={16} /> Print card</button>}
          </div>
          {notice && <p role="status" className="text-center text-xs text-muted-foreground">{notice}</p>}
          <p className="text-center text-xs leading-relaxed text-muted-foreground">Test your code with a phone camera before printing or sharing.</p>
        </div>
      </section>

      <section className={panel + " space-y-4 print:hidden lg:col-start-1 lg:row-start-2"} aria-label="QR design">
        <DesignControls design={design} change={patch => {
          setDesign(old => ({ ...old, ...patch }));
          setNotice("");
        }} reset={() => {
          setDesign(classic);
          setLogo("");
          setLogoError("");
          setLevel("M");
          setMargin(true);
          setNotice("");
        }} />
        <div className="space-y-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-medium">
            <label>Error correction
              <select value={effectiveLevel} disabled={!!logo} onChange={e => setLevel(e.target.value as Level)}
                className="ml-2 rounded-lg border border-border bg-card px-2 py-2">
                <option value="L">L · Low</option><option value="M">M · Medium</option>
                <option value="Q">Q · Quartile</option><option value="H">H · High</option>
              </select>
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={margin} onChange={e => setMargin(e.target.checked)} className="size-4 accent-indigo-600" />Quiet zone</label>
          </div>
          {!margin && <p className={warning}>Leave clear space around the code when placing it in a design.</p>}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="relative flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 font-medium focus-within:ring-2 focus-within:ring-indigo-500">
              <ImagePlus size={16} /> {loadingLogo ? "Loading…" : logo ? "Replace logo" : "Add center logo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="absolute inset-0 w-full cursor-pointer opacity-0"
                disabled={loadingLogo} onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) void chooseLogo(file);
                  e.target.value = "";
                }} />
            </label>
            {logo && <button aria-label="Remove logo" disabled={loadingLogo} className="rounded-lg p-2 hover:bg-muted"
              onClick={() => { setLogo(""); setLogoError(""); setNotice(""); }}><X size={16} /></button>}
            <span className="text-muted-foreground">{logo ? "High correction enabled" : "JPG, PNG or WEBP · 5 MB"}</span>
          </div>
          {logo && (
            <label className="block text-xs font-medium">Logo size · {design.logoSize}%
              <input type="range" aria-label="Logo size" min="8" max="18" value={design.logoSize}
                onChange={e => setDesign({ ...design, logoSize: Number(e.target.value) })}
                className="mt-2 block w-full accent-indigo-600" />
            </label>
          )}
          {logoError && <p role="alert" className={warning}>{logoError}</p>}
        </div>
      </section>
    </div>
  );
}

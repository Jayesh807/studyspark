"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Gauge,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  MAX_IMAGE_FILE_SIZE_BYTES,
  downloadBlob,
  formatFileSize,
  type ImageItem,
} from "@/lib/tools/image-converter";
import {
  KB_PRESETS,
  MAX_TARGET_KB,
  MIN_TARGET_KB,
  compressImageToTargetKb,
  loadCompressorImage,
  type CompressedResult,
  type CompressorFormat,
} from "@/lib/tools/image-compressor";

export interface ImageCompressorStudioProps {
  className?: string;
}

export function ImageCompressorStudio({ className }: ImageCompressorStudioProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadId = useRef(0);
  const [item, setItem] = useState<ImageItem | null>(null);
  const [customKbInput, setCustomKbInput] = useState("100");
  const [format, setFormat] = useState<CompressorFormat>("jpg");
  const [allowDownscale, setAllowDownscale] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const targetKb = Number(customKbInput);
  const validTarget = Number.isInteger(targetKb) && targetKb >= MIN_TARGET_KB && targetKb <= MAX_TARGET_KB;
  const request = useMemo(() => item && validTarget
    ? { item, targetKb, format, allowDownscale }
    : null, [item, validTarget, targetKb, format, allowDownscale]);
  const [outcome, setOutcome] = useState<{
    request: typeof request;
    result?: CompressedResult;
    error?: string;
  } | null>(null);

  useEffect(() => () => { loadId.current++; }, []);
  useEffect(() => () => {
    if (item) URL.revokeObjectURL(item.previewUrl);
  }, [item]);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const { signal } = controller;
    let url: string | undefined;
    const timer = window.setTimeout(async () => {
      try {
        const result = await compressImageToTargetKb(request.item, request, signal);
        if (signal.aborted) return URL.revokeObjectURL(result.url);
        url = result.url;
        setOutcome({ request, result });
      } catch (error) {
        if (!signal.aborted) {
          setOutcome({ request, error: error instanceof Error ? error.message : "Could not compress image." });
        }
      }
    }, 140);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [request]);

  const current = outcome?.request === request ? outcome : null;
  const activeResult = current?.result;
  const isCompressing = loading || (!!request && !current);

  const handleFile = async (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const id = ++loadId.current;
    setErrorMessage(null);
    setLoading(true);
    try {
      if (files.length > 1) throw new Error("Choose one image at a time.");
      const loaded = await loadCompressorImage(file);
      if (id !== loadId.current) return URL.revokeObjectURL(loaded.previewUrl);
      setItem(loaded);
    } catch (error) {
      if (id === loadId.current) {
        setErrorMessage(error instanceof Error ? error.message : "Unsupported or invalid image file.");
      }
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  };

  const handleReset = () => {
    loadId.current++;
    setLoading(false);
    setItem(null);
    setOutcome(null);
    setErrorMessage(null);
  };

  const handleDownload = () => {
    if (!activeResult?.hitTarget || isCompressing) return;
    downloadBlob(activeResult.blob, activeResult.filename);
    toast.success(`Downloaded ${activeResult.filename}`);
  };

  const savedPercent =
    item && activeResult && item.size > 0
      ? Math.round(((item.size - activeResult.size) / item.size) * 100)
      : null;

  return (
    <div className={cn("w-full max-w-6xl mx-auto flex flex-col gap-5 py-2", className)}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void handleFile(e.target.files);
          }
          e.target.value = "";
        }}
      />

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/70 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/20">
            <Gauge className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-foreground">
              Image Compressor
            </h1>
            <p className="text-xs text-muted-foreground">
              Set a maximum file size and compare the result before downloading.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="secondary"
            className="gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-500"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            100% Client-Side
          </Badge>
          {item && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 rounded-full text-xs gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Change Image
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                className="h-8 rounded-full text-xs gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Inline Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span className="break-all">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
            className="rounded-lg p-1 hover:bg-destructive/15 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Upload Dropzone OR Compressor Workspace */}
      {!item ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            if (e.dataTransfer.files) {
              void handleFile(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "group cursor-pointer rounded-3xl border-2 border-dashed p-10 sm:p-16 text-center transition-all duration-200 flex flex-col items-center justify-center gap-4 bg-card/50 backdrop-blur-md",
            isDragging
              ? "border-teal-400 bg-teal-500/10 scale-[1.01]"
              : "border-border/70 hover:border-teal-400/70 hover:bg-card/80"
          )}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-400 group-hover:scale-105 transition-transform">
            <UploadCloud className="h-8 w-8" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-lg font-bold text-foreground">
              Drop an image here or click to browse
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Supports JPG, PNG, and WEBP up to {formatFileSize(MAX_IMAGE_FILE_SIZE_BYTES)}. Ideal for exam portals, forms, and applications with strict KB limits.
            </p>
          </div>
          <Button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 px-6 text-xs font-bold text-white shadow-md hover:brightness-110"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {loading ? "Opening image…" : "Select Image"}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_0.7fr] gap-5 items-start">
          {/* Left: Preview */}
          <div className="rounded-3xl border border-border/60 bg-card/70 p-4 sm:p-5 backdrop-blur-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ImageIcon className="h-4 w-4 text-teal-400 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Preview
                </span>
                <Badge variant="outline" className="min-w-0 shrink text-[11px] font-medium max-w-[180px]">
                  <span className="truncate">{item.name}</span>
                </Badge>
              </div>

              {savedPercent !== null && activeResult && (
                <div className="flex flex-wrap items-center gap-2" aria-live="polite">
                  <Badge
                    variant="secondary"
                    className={cn(
                      "text-[11px] font-bold",
                      savedPercent >= 0
                        ? "bg-emerald-500/15 text-emerald-500"
                        : "bg-amber-500/15 text-amber-500"
                    )}
                  >
                    {savedPercent >= 0 ? `${savedPercent}% Saved` : `+${Math.abs(savedPercent)}% Larger`}
                  </Badge>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "text-[11px] font-bold gap-1",
                      activeResult.hitTarget
                        ? "bg-teal-500/15 text-teal-400"
                        : "bg-amber-500/15 text-amber-400"
                    )}
                  >
                    {activeResult.hitTarget ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        ≤ {targetKb} KB
                      </>
                    ) : (
                      "Min Size Reached"
                    )}
                  </Badge>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-4">
              {/* Original */}
              <div className="rounded-2xl border border-border/50 bg-muted/25 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Original</span>
                  <span className="font-bold text-foreground">{formatFileSize(item.size)}</span>
                </div>
                <div className="flex h-32 sm:h-56 items-center justify-center overflow-hidden rounded-xl bg-background/60 p-2">
                  <img
                    src={item.previewUrl}
                    alt={`Original ${item.name}`}
                    className="max-h-full max-w-full object-contain rounded"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground text-center">
                  {item.width} × {item.height} px
                </p>
              </div>

              {/* Compressed */}
              <div className="rounded-2xl border border-teal-500/30 bg-teal-500/[0.04] p-3 space-y-2.5 relative">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                  <span className="font-semibold text-teal-400">
                    Compressed ({format.toUpperCase()})
                  </span>
                  <span className="font-bold text-foreground">
                    {activeResult ? formatFileSize(activeResult.size) : "—"}
                  </span>
                </div>
                <div className="relative flex h-32 sm:h-56 items-center justify-center overflow-hidden rounded-xl bg-background/60 p-2">
                  {activeResult ? (
                    <img
                      src={activeResult.url}
                      alt={`Compressed ${item.name}`}
                      className="max-h-full max-w-full object-contain rounded"
                    />
                  ) : isCompressing ? (
                    <Loader2 className="h-6 w-6 animate-spin text-teal-400" />
                  ) : null}
                </div>
                <p className="text-[11px] text-muted-foreground text-center">
                  {activeResult
                    ? `${activeResult.width} × ${activeResult.height} px${activeResult.iterations ? "" : " • Already fits"}`
                    : isCompressing ? "Calculating..." : "No preview"}
                </p>
              </div>
            </div>

            {current?.error && <p role="alert" className="text-sm text-red-400">{current.error}</p>}
            {activeResult && !activeResult.hitTarget && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
                Could not reach {targetKb} KB. Increase the limit
                {!allowDownscale ? " or enable auto-downscaling." : "."}
              </p>
            )}
          </div>

          {/* Right: Target KB, Format & Download Controls */}
          <div className="rounded-3xl border border-border/60 bg-card/70 p-5 backdrop-blur-md space-y-5">
            {/* Target KB Presets */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                Target Max Size (KB)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
                {KB_PRESETS.map((preset) => {
                  const active = targetKb === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCustomKbInput(String(preset))}
                      className={cn(
                        "rounded-xl border py-2 px-3 text-xs font-bold transition-all",
                        active
                          ? "border-teal-400 bg-teal-500/15 text-foreground shadow-sm"
                          : "border-border/60 bg-background/50 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {preset} KB
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Input
                  type="number"
                  min={MIN_TARGET_KB}
                  max={MAX_TARGET_KB}
                  value={customKbInput}
                  onChange={(e) => setCustomKbInput(e.target.value)}
                  aria-invalid={!validTarget}
                  aria-label="Custom target size in KB"
                  className="h-9 rounded-xl text-xs font-semibold"
                />
                <span className="text-xs font-bold text-muted-foreground shrink-0">KB</span>
              </div>
            </div>

            {!validTarget && (
              <p role="alert" className="text-xs text-amber-400">
                Enter a whole number from {MIN_TARGET_KB} to {MAX_TARGET_KB} KB.
              </p>
            )}

            {/* Output Format */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                Output Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["jpg", "webp"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    aria-pressed={format === fmt}
                    onClick={() => setFormat(fmt)}
                    className={cn(
                      "rounded-xl border py-2.5 text-xs font-bold uppercase transition-all",
                      format === fmt
                        ? "border-teal-400 bg-teal-500/15 text-foreground"
                        : "border-border/60 bg-background/50 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {/* Dimension Downscale Toggle */}
            <div className="rounded-2xl border border-border/50 bg-background/40 p-3 flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">
                  Auto-downscale dimensions
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Reduce dimensions only when quality adjustments alone can’t meet the limit.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-label="Auto-downscale dimensions"
                aria-checked={allowDownscale}
                onClick={() => setAllowDownscale((prev) => !prev)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
                  allowDownscale
                    ? "border-teal-400 bg-teal-500"
                    : "border-border bg-muted"
                )}
              >
                <span
                  className={cn(
                    "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform",
                    allowDownscale ? "translate-x-5" : "translate-x-1"
                  )}
                />
              </button>
            </div>

            {/* Download Action */}
            <div className="space-y-2 border-t border-border/50 pt-4">
              <Button
                type="button"
                disabled={!activeResult?.hitTarget || isCompressing}
                onClick={handleDownload}
                className="w-full h-11 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-500 text-xs sm:text-sm font-bold text-white shadow-lg shadow-teal-500/20 hover:brightness-110"
              >
                {isCompressing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Compressing...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Download {format.toUpperCase()}
                  </>
                )}
              </Button>
              <p className="text-[11px] text-center text-muted-foreground">
                Images stay on your device. 1 KB = 1,024 bytes.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

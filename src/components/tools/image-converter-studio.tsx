"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import {
  MAX_IMAGE_COUNT,
  MAX_IMAGE_FILE_SIZE_BYTES,
  buildPdfFromImages,
  convertImageWithCanvas,
  downloadBlob,
  formatFileSize,
  loadImageItem,
  type ConvertedPreview,
  type ImageItem,
  type OutputMode,
  type PdfPageSize,
} from "@/lib/tools/image-converter";

const OUTPUT_MODES: Array<{
  id: OutputMode;
  label: string;
  sublabel: string;
}> = [
  { id: "jpg", label: "JPG", sublabel: "Smallest photos" },
  { id: "png", label: "PNG", sublabel: "Lossless + alpha" },
  { id: "webp", label: "WEBP", sublabel: "Modern web" },
  { id: "pdf", label: "PDF", sublabel: "Combine pages" },
];

const PDF_PAGE_SIZES: Array<{ id: PdfPageSize; label: string }> = [
  { id: "a4", label: "A4" },
  { id: "letter", label: "Letter" },
  { id: "fit", label: "Fit Image" },
];

const PDF_MARGINS: Array<{ value: number; label: string }> = [
  { value: 0, label: "None" },
  { value: 16, label: "Small" },
  { value: 32, label: "Normal" },
];

export interface ImageConverterStudioProps {
  className?: string;
}

export function ImageConverterStudio({ className }: ImageConverterStudioProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<ImageItem[]>([]);
  const previewUrlRef = useRef<string | null>(null);

  const [items, setItems] = useState<ImageItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [outputMode, setOutputMode] = useState<OutputMode>("pdf");
  const [quality, setQuality] = useState<number>(85);
  const [pdfPageSize, setPdfPageSize] = useState<PdfPageSize>("a4");
  const [pdfMargin, setPdfMargin] = useState<number>(24);
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<ConvertedPreview | null>(null);
  const [isRenderingPreview, setIsRenderingPreview] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const selectedItem = useMemo(() => {
    if (!items.length) return null;
    return items.find((item) => item.id === selectedId) ?? items[0];
  }, [items, selectedId]);

  const selectedIndex = useMemo(() => {
    if (!selectedItem) return -1;
    return items.findIndex((item) => item.id === selectedItem.id);
  }, [items, selectedItem]);

  useEffect(() => {
    if (!selectedItem || outputMode === "pdf") {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsRenderingPreview(true);
      try {
        const nextPreview = await convertImageWithCanvas(selectedItem, outputMode, quality);
        if (cancelled) {
          URL.revokeObjectURL(nextPreview.url);
          return;
        }
        if (previewUrlRef.current) {
          URL.revokeObjectURL(previewUrlRef.current);
        }
        previewUrlRef.current = nextPreview.url;
        setPreview(nextPreview);
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : "Could not generate image preview.";
          setErrors((prev) => (prev.includes(message) ? prev : [...prev, message]));
        }
      } finally {
        if (!cancelled) {
          setIsRenderingPreview(false);
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [selectedItem, outputMode, quality]);

  const activePreview = outputMode === "pdf" || !selectedItem ? null : preview;

  const handleFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (!incoming.length) return;

    const remainingSlots = MAX_IMAGE_COUNT - itemsRef.current.length;
    if (remainingSlots <= 0) {
      setErrors([`Maximum ${MAX_IMAGE_COUNT} images reached. Remove some images before adding more.`]);
      return;
    }

    const nextErrors: string[] = [];
    const filesToProcess = incoming.slice(0, remainingSlots);
    if (incoming.length > remainingSlots) {
      nextErrors.push(
        `Only ${remainingSlots} more image${remainingSlots === 1 ? "" : "s"} can be added (limit ${MAX_IMAGE_COUNT}).`
      );
    }

    const loaded: ImageItem[] = [];
    for (const file of filesToProcess) {
      try {
        const item = await loadImageItem(file);
        loaded.push(item);
      } catch (error) {
        nextErrors.push(
          error instanceof Error ? error.message : `Could not load "${file.name}".`
        );
      }
    }

    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded]);
      setSelectedId((prev) => prev ?? loaded[0].id);
      toast.success(
        `Added ${loaded.length} image${loaded.length === 1 ? "" : "s"} ready for conversion.`
      );
    }

    setErrors(nextErrors);
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((item) => item.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const clearAll = () => {
    for (const item of itemsRef.current) {
      URL.revokeObjectURL(item.previewUrl);
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setItems([]);
    setSelectedId(null);
    setPreview(null);
    setErrors([]);
  };

  const handleDownloadSelected = async () => {
    if (!selectedItem || outputMode === "pdf") return;
    setIsExporting(true);
    try {
      const result = await convertImageWithCanvas(selectedItem, outputMode, quality);
      try {
        downloadBlob(result.blob, result.filename);
      } finally {
        URL.revokeObjectURL(result.url);
      }
      toast.success(`Downloaded ${result.filename}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to convert image.";
      toast.error(message);
      setErrors((prev) => [...prev, message]);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportAll = async () => {
    if (!items.length) return;
    setIsExporting(true);
    try {
      if (outputMode === "pdf") {
        const pdfBlob = await buildPdfFromImages(items, {
          pageSize: pdfPageSize,
          marginPt: pdfMargin,
          qualityPercent: quality,
        });
        const baseName = items.length === 1
          ? items[0].name.replace(/\.[^/.]+$/, "")
          : "studysparks-images";
        downloadBlob(pdfBlob, `${baseName}.pdf`);
        toast.success(`Combined ${items.length} image${items.length === 1 ? "" : "s"} into PDF.`);
      } else {
        for (const item of items) {
          const converted = await convertImageWithCanvas(item, outputMode, quality);
          try {
            downloadBlob(converted.blob, converted.filename);
          } finally {
            URL.revokeObjectURL(converted.url);
          }
        }
        toast.success(`Downloaded ${items.length} ${outputMode.toUpperCase()} file${items.length === 1 ? "" : "s"}.`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Export failed. Please try again.";
      toast.error(message);
      setErrors((prev) => [...prev, message]);
    } finally {
      setIsExporting(false);
    }
  };

  const sizeDeltaPercent =
    selectedItem && activePreview
      ? Math.round(((activePreview.size - selectedItem.size) / selectedItem.size) * 100)
      : null;

  return (
    <div
      className={cn(
        "w-full max-w-6xl mx-auto flex flex-col gap-5 py-2",
        className
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void handleFiles(e.target.files);
          }
          e.target.value = "";
        }}
      />

      {/* Minimalist Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/70 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-500 to-cyan-500 text-white shadow-md shadow-sky-500/20">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-foreground">
              Image to PDF & Format Converter
            </h1>
            <p className="text-xs text-muted-foreground">
              Convert JPG, PNG, WEBP or combine multiple photos into a PDF directly in your browser.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-500"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            100% Client-Side
          </Badge>
          {items.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={clearAll}
              className="h-8 rounded-full text-xs gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Inline Error Banner */}
      {errors.length > 0 && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <ul className="space-y-1">
              {errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={() => setErrors([])}
            aria-label="Dismiss errors"
            className="rounded-lg p-1 hover:bg-destructive/15 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Empty State Dropzone OR Two-Column Studio */}
      {items.length === 0 ? (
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
              void handleFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "group cursor-pointer rounded-3xl border-2 border-dashed p-10 sm:p-16 text-center transition-all duration-200 flex flex-col items-center justify-center gap-4 bg-card/50 backdrop-blur-md",
            isDragging
              ? "border-sky-400 bg-sky-500/10 scale-[1.01]"
              : "border-border/70 hover:border-sky-400/70 hover:bg-card/80"
          )}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400 group-hover:scale-105 transition-transform">
            <UploadCloud className="h-8 w-8" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-lg font-bold text-foreground">
              Drop images here or click to upload
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Supports JPG, PNG, WEBP, GIF, and BMP up to {formatFileSize(MAX_IMAGE_FILE_SIZE_BYTES)} per image (max {MAX_IMAGE_COUNT} images). No server uploads.
            </p>
          </div>
          <Button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 px-6 text-xs font-bold text-white shadow-md hover:brightness-110"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Select Images
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-5 items-start">
          {/* Left Column: Live Preview & Image Queue */}
          <div className="flex flex-col gap-4">
            {/* Live Preview Card */}
            <div className="rounded-3xl border border-border/60 bg-card/70 p-4 sm:p-5 backdrop-blur-md space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Live Preview
                  </span>
                  {selectedItem && (
                    <Badge variant="outline" className="text-[11px] font-medium max-w-[200px] truncate">
                      {selectedItem.name}
                    </Badge>
                  )}
                </div>

                {outputMode === "pdf" ? (
                  <span className="text-xs font-medium text-muted-foreground">
                    Page {selectedIndex + 1} of {items.length}
                  </span>
                ) : activePreview && selectedItem ? (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">
                      {formatFileSize(selectedItem.size)} →{" "}
                      <strong className="text-foreground">
                        {formatFileSize(activePreview.size)}
                      </strong>
                    </span>
                    {sizeDeltaPercent !== null && (
                      <Badge
                        variant="secondary"
                        className={cn(
                          "text-[10px] font-bold",
                          sizeDeltaPercent <= 0
                            ? "bg-emerald-500/15 text-emerald-500"
                            : "bg-amber-500/15 text-amber-500"
                        )}
                      >
                        {sizeDeltaPercent <= 0 ? `${sizeDeltaPercent}%` : `+${sizeDeltaPercent}%`}
                      </Badge>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="relative flex min-h-[280px] sm:min-h-[340px] items-center justify-center overflow-hidden rounded-2xl border border-border/50 bg-muted/30 p-4">
                {selectedItem ? (
                  outputMode === "pdf" ? (
                    <div
                      className="flex items-center justify-center rounded-lg bg-white shadow-xl border border-border/40 transition-all"
                      style={{
                        padding: `${Math.max(4, Math.round(pdfMargin / 2))}px`,
                        maxWidth: "100%",
                        maxHeight: "310px",
                      }}
                    >
                      <img
                        src={selectedItem.previewUrl}
                        alt={selectedItem.name}
                        className="max-h-[270px] max-w-full object-contain"
                      />
                    </div>
                  ) : (
                    <>
                      <img
                        src={activePreview?.url ?? selectedItem.previewUrl}
                        alt={selectedItem.name}
                        className="max-h-[310px] max-w-full rounded-lg object-contain shadow-sm"
                      />
                      {isRenderingPreview && (
                        <div className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow">
                          <Loader2 className="h-3 w-3 animate-spin text-sky-400" />
                          Updating...
                        </div>
                      )}
                    </>
                  )
                ) : null}
              </div>

              {selectedItem && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Resolution: {selectedItem.width} × {selectedItem.height} px
                  </span>
                  {outputMode !== "pdf" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={isExporting || isRenderingPreview}
                      onClick={() => void handleDownloadSelected()}
                      className="h-8 rounded-full text-xs gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download {outputMode.toUpperCase()}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Image Queue & Reorder */}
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
                  void handleFiles(e.dataTransfer.files);
                }
              }}
              className={cn(
                "rounded-3xl border bg-card/70 p-4 backdrop-blur-md space-y-3 transition-colors",
                isDragging ? "border-sky-400 bg-sky-500/5" : "border-border/60"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Images ({items.length}/{MAX_IMAGE_COUNT})
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={items.length >= MAX_IMAGE_COUNT}
                  className="h-8 rounded-full text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Images
                </Button>
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {items.map((item, idx) => {
                  const isSelected = selectedItem?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-2xl border p-2.5 cursor-pointer transition-all",
                        isSelected
                          ? "border-sky-400/70 bg-sky-500/10"
                          : "border-border/50 bg-background/50 hover:border-border"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.previewUrl}
                          alt={item.name}
                          className="h-11 w-11 shrink-0 rounded-xl object-cover border border-border/50"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground truncate">
                            {idx + 1}. {item.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {item.width}×{item.height} • {formatFileSize(item.size)}
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          aria-label={`Move ${item.name} up`}
                          className="h-7 w-7 rounded-lg"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={idx === items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          aria-label={`Move ${item.name} down`}
                          className="h-7 w-7 rounded-lg"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="h-7 w-7 rounded-lg text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Format, Quality & Export Controls */}
          <div className="rounded-3xl border border-border/60 bg-card/70 p-5 backdrop-blur-md space-y-6">
            {/* Format Selector */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                Output Format
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {OUTPUT_MODES.map((mode) => {
                  const active = outputMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setOutputMode(mode.id)}
                      className={cn(
                        "rounded-2xl border p-3 text-left transition-all",
                        active
                          ? "border-sky-400 bg-sky-500/15 shadow-sm"
                          : "border-border/60 bg-background/50 hover:border-border"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-foreground">{mode.label}</span>
                        {active && <CheckCircle2 className="h-4 w-4 text-sky-400" />}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{mode.sublabel}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quality Slider */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {outputMode === "pdf" ? "Image Quality in PDF" : "Compression Quality"}
                </label>
                <span className="text-xs font-bold text-foreground">
                  {outputMode === "png" ? "Lossless (100%)" : `${quality}%`}
                </span>
              </div>

              {outputMode === "png" ? (
                <p className="rounded-xl border border-border/50 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  PNG uses lossless compression and preserves transparent backgrounds.
                </p>
              ) : (
                <>
                  <Slider
                    min={10}
                    max={100}
                    step={5}
                    value={[quality]}
                    onValueChange={(vals) => {
                      if (typeof vals[0] === "number") setQuality(vals[0]);
                    }}
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>Smaller file (10%)</span>
                    <span>Best quality (100%)</span>
                  </div>
                </>
              )}
            </div>

            {/* PDF Page Options */}
            {outputMode === "pdf" && (
              <div className="space-y-4 border-t border-border/50 pt-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                    PDF Page Size
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PDF_PAGE_SIZES.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setPdfPageSize(option.id)}
                        className={cn(
                          "rounded-xl border py-2 text-xs font-semibold transition-all",
                          pdfPageSize === option.id
                            ? "border-sky-400 bg-sky-500/15 text-foreground"
                            : "border-border/60 bg-background/50 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                    Page Margin
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PDF_MARGINS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setPdfMargin(option.value)}
                        className={cn(
                          "rounded-xl border py-2 text-xs font-semibold transition-all",
                          pdfMargin === option.value
                            ? "border-sky-400 bg-sky-500/15 text-foreground"
                            : "border-border/60 bg-background/50 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Primary Download Action */}
            <div className="space-y-2.5 border-t border-border/50 pt-4">
              <Button
                type="button"
                disabled={isExporting || items.length === 0}
                onClick={() => void handleExportAll()}
                className="w-full h-11 rounded-2xl bg-gradient-to-r from-sky-500 to-cyan-500 text-xs sm:text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:brightness-110"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing in browser...
                  </>
                ) : outputMode === "pdf" ? (
                  <>
                    <FileText className="mr-2 h-4 w-4" />
                    Combine & Download PDF ({items.length} {items.length === 1 ? "page" : "pages"})
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    {items.length === 1
                      ? `Download ${outputMode.toUpperCase()}`
                      : `Convert & Download All (${items.length})`}
                  </>
                )}
              </Button>
              <p className="text-[11px] text-center text-muted-foreground">
                Zero uploads — all Canvas conversions and PDF assembly run locally on your device.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

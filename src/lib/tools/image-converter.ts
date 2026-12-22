export type ImageTargetFormat = "jpg" | "png" | "webp";
export type OutputMode = ImageTargetFormat | "pdf";
export type PdfPageSize = "a4" | "letter" | "fit";

export interface ImageItem {
  id: string;
  file: File;
  name: string;
  size: number;
  mimeType: string;
  width: number;
  height: number;
  previewUrl: string;
}

export interface ConvertedPreview {
  blob: Blob;
  url: string;
  size: number;
  width: number;
  height: number;
  filename: string;
  mimeType: string;
}

export interface PdfExportOptions {
  pageSize: PdfPageSize;
  marginPt: number;
  qualityPercent: number;
}

export const MAX_IMAGE_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB per image
export const MAX_IMAGE_COUNT = 25;

const SUPPORTED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
]);

const SUPPORTED_EXTENSIONS = /\.(jpe?g|png|webp|gif|bmp)$/i;

const FORMAT_META: Record<ImageTargetFormat, { mimeType: string; extension: string }> = {
  jpg: { mimeType: "image/jpeg", extension: "jpg" },
  png: { mimeType: "image/png", extension: "png" },
  webp: { mimeType: "image/webp", extension: "webp" },
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, "") || "image";
}

export function isSupportedImageFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime && SUPPORTED_MIME_TYPES.has(mime)) return true;
  return SUPPORTED_EXTENSIONS.test(file.name);
}

export function validateImageFile(file: File): string | null {
  if (!isSupportedImageFile(file)) {
    return `"${file.name}" is not a supported image. Use JPG, PNG, WEBP, GIF, or BMP.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty (0 bytes).`;
  }
  if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
    return `"${file.name}" (${formatFileSize(file.size)}) exceeds the ${formatFileSize(MAX_IMAGE_FILE_SIZE_BYTES)} limit.`;
  }
  return null;
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image data."));
    img.src = url;
  });
}

export async function loadImageItem(file: File): Promise<ImageItem> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const previewUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(previewUrl);
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error(`"${file.name}" has invalid image dimensions.`);
    }

    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    return {
      id,
      file,
      name: file.name,
      size: file.size,
      mimeType: file.type || "image/png",
      width: img.naturalWidth,
      height: img.naturalHeight,
      previewUrl,
    };
  } catch (error) {
    URL.revokeObjectURL(previewUrl);
    if (error instanceof Error && error.message.includes(file.name)) {
      throw error;
    }
    throw new Error(`"${file.name}" appears corrupted or unreadable in this browser.`);
  }
}

async function renderToCanvasBlob(
  imageUrl: string,
  width: number,
  height: number,
  mimeType: string,
  quality?: number,
  fillWhiteBackground = false
): Promise<Blob> {
  const img = await loadHtmlImage(imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("HTML5 Canvas 2D context is unavailable in this browser.");
  }

  if (fillWhiteBackground) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }

  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), mimeType, quality);
  });

  if (!blob) {
    throw new Error(`Browser failed to encode image as ${mimeType}.`);
  }

  return blob;
}

export async function convertImageWithCanvas(
  item: ImageItem,
  format: ImageTargetFormat,
  qualityPercent: number
): Promise<ConvertedPreview> {
  const { mimeType, extension } = FORMAT_META[format];
  const clampedQuality = Math.min(1, Math.max(0.1, qualityPercent / 100));
  const useQuality = format === "png" ? undefined : clampedQuality;

  const blob = await renderToCanvasBlob(
    item.previewUrl,
    item.width,
    item.height,
    mimeType,
    useQuality,
    format === "jpg"
  );

  return {
    blob,
    url: URL.createObjectURL(blob),
    size: blob.size,
    width: item.width,
    height: item.height,
    filename: `${stripFileExtension(item.name)}.${extension}`,
    mimeType,
  };
}

export async function buildPdfFromImages(
  items: ImageItem[],
  options: PdfExportOptions
): Promise<Blob> {
  if (!items.length) {
    throw new Error("Add at least one image before creating a PDF.");
  }

  const { PDFDocument, PageSizes } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const clampedQuality = Math.min(1, Math.max(0.1, options.qualityPercent / 100));
  const margin = Math.max(0, options.marginPt);

  for (const item of items) {
    // Re-encode through Canvas to JPEG with white background so EXIF orientation,
    // WEBP, GIF, BMP, and alpha-channel PNGs all embed reliably in pdf-lib.
    const jpegBlob = await renderToCanvasBlob(
      item.previewUrl,
      item.width,
      item.height,
      "image/jpeg",
      clampedQuality,
      true
    );
    const bytes = new Uint8Array(await jpegBlob.arrayBuffer());
    const embeddedImage = await pdfDoc.embedJpg(bytes);

    let pageWidth: number;
    let pageHeight: number;

    if (options.pageSize === "fit") {
      pageWidth = item.width + margin * 2;
      pageHeight = item.height + margin * 2;
    } else {
      const base = options.pageSize === "letter" ? PageSizes.Letter : PageSizes.A4;
      const isLandscape = item.width > item.height;
      pageWidth = isLandscape ? base[1] : base[0];
      pageHeight = isLandscape ? base[0] : base[1];
    }

    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    const usableWidth = Math.max(1, pageWidth - margin * 2);
    const usableHeight = Math.max(1, pageHeight - margin * 2);

    const scale = Math.min(usableWidth / item.width, usableHeight / item.height);
    const drawWidth = item.width * scale;
    const drawHeight = item.height * scale;
    const x = (pageWidth - drawWidth) / 2;
    const y = (pageHeight - drawHeight) / 2;

    page.drawImage(embeddedImage, {
      x,
      y,
      width: drawWidth,
      height: drawHeight,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

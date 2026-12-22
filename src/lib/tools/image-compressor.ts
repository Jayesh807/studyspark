import {
  MAX_IMAGE_FILE_SIZE_BYTES,
  formatFileSize,
  loadImageItem,
  stripFileExtension,
  type ImageItem,
} from "./image-converter";

export type CompressorFormat = "jpg" | "webp";

export const KB_PRESETS = [20, 50, 100, 200] as const;
export const MIN_TARGET_KB = 1;
export const MAX_TARGET_KB = 10240;

export interface CompressOptions {
  targetKb: number;
  format: CompressorFormat;
  allowDownscale: boolean;
}

export interface CompressedResult {
  blob: Blob;
  url: string;
  size: number;
  width: number;
  height: number;
  filename: string;
  mimeType: string;
  qualityUsed: number;
  scaleUsed: number;
  hitTarget: boolean;
  iterations: number;
}

const COMPRESSOR_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const COMPRESSOR_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

export function isSupportedCompressorFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime) return COMPRESSOR_MIME_TYPES.has(mime);
  return COMPRESSOR_EXTENSIONS.test(file.name);
}

export function validateCompressorFile(file: File): string | null {
  if (!isSupportedCompressorFile(file)) {
    return `"${file.name}" is not supported. Please upload a JPG, PNG, or WEBP image.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty (0 bytes).`;
  }
  if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
    return `"${file.name}" (${formatFileSize(file.size)}) exceeds the ${formatFileSize(MAX_IMAGE_FILE_SIZE_BYTES)} limit.`;
  }
  return null;
}

export async function loadCompressorImage(file: File): Promise<ImageItem> {
  const validationError = validateCompressorFile(file);
  if (validationError) {
    throw new Error(validationError);
  }
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...header);
  const mimeType = signature.startsWith("\xff\xd8\xff") ? "image/jpeg"
    : signature.startsWith("\x89PNG\r\n\x1a\n") ? "image/png"
    : signature.startsWith("RIFF") && signature.slice(8) === "WEBP" ? "image/webp"
    : null;
  if (!mimeType) throw new Error("Invalid image data. Choose a JPG, PNG, or WEBP file.");

  const item = await loadImageItem(file);
  if (item.width * item.height > 32_000_000 || Math.max(item.width, item.height) > 16383) {
    URL.revokeObjectURL(item.previewUrl);
    throw new Error("Image resolution is too large. Use up to 32 megapixels and 16,383 pixels per side.");
  }
  return { ...item, mimeType };
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image data."));
    img.src = url;
  });
}

async function encode(canvas: HTMLCanvasElement, mime: string, quality: number, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, quality / 100)
  );
  signal?.throwIfAborted();
  if (!blob?.size) throw new Error("Canvas could not encode this image. Try a smaller image.");
  if (blob.type !== mime) throw new Error("This browser cannot export the selected format. Try JPG.");
  return { blob, quality };
}

// Probe the lowest quality first to avoid repeated large encodes when resizing is inevitable.
async function searchQuality(canvas: HTMLCanvasElement, mime: string, limit: number, signal?: AbortSignal) {
  let low = 1;
  let high = 96;
  let best = await encode(canvas, mime, low, signal);
  let iterations = 1;
  if (best.blob.size <= limit) {
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const candidate = await encode(canvas, mime, mid, signal);
      iterations++;
      if (candidate.blob.size <= limit) {
        best = candidate;
        low = mid;
      } else {
        high = mid - 1;
      }
    }
  }
  return { ...best, iterations };
}

export async function compressImageToTargetKb(
  item: ImageItem,
  { targetKb, format, allowDownscale }: CompressOptions,
  signal?: AbortSignal
): Promise<CompressedResult> {
  if (!Number.isInteger(targetKb) || targetKb < MIN_TARGET_KB || targetKb > MAX_TARGET_KB) {
    throw new Error(`Enter a whole number from ${MIN_TARGET_KB} to ${MAX_TARGET_KB} KB.`);
  }
  signal?.throwIfAborted();
  const limit = targetKb * 1024;
  const mimeType = format === "webp" ? "image/webp" : "image/jpeg";
  const filename = `${stripFileExtension(item.name)}-${targetKb}kb.${format}`;
  let iterations = 0;
  let scale = 1;

  function result(blob: Blob, width: number, height: number, qualityUsed: number): CompressedResult {
    return {
      blob, width, height, filename, mimeType, iterations, qualityUsed,
      size: blob.size,
      url: URL.createObjectURL(blob),
      scaleUsed: scale,
      hitTarget: blob.size <= limit,
    };
  }

  if (item.mimeType === mimeType && item.size <= limit) {
    return result(item.file, item.width, item.height, 100);
  }

  const img = await loadHtmlImage(item.previewUrl);
  const canvas = document.createElement("canvas");
  try {
    while (true) {
      signal?.throwIfAborted();
      const width = canvas.width = Math.max(1, Math.round(item.width * scale));
      const height = canvas.height = Math.max(1, Math.round(item.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is unavailable. Try a smaller image or another browser.");
      if (format === "jpg") {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, width, height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);

      const attempt = await searchQuality(canvas, mimeType, limit, signal);
      iterations += attempt.iterations;
      if (attempt.blob.size <= limit || !allowDownscale || (width === 1 && height === 1)) {
        return result(attempt.blob, width, height, attempt.quality);
      }
      // Estimate the required pixel area and keep the source aspect ratio.
      scale *= Math.min(0.8, Math.sqrt(limit / attempt.blob.size) * 0.92);
    }
  } finally {
    canvas.width = canvas.height = 0;
  }
}

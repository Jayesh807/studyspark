export type PhotoFormat = "jpg" | "png";

// Canvas defaults to 96 dpi. Set the density without resampling the photo.
export async function withPrintDensity(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (blob.type === "image/jpeg") {
    // JFIF units = inches, X and Y density = 300 (0x012c).
    if (bytes[2] === 255 && bytes[3] === 224 && String.fromCharCode(...bytes.slice(6, 11)) === "JFIF\0") {
      bytes.set([1, 1, 44, 1, 44], 13);
      return new Blob([bytes], { type: blob.type });
    }
    const jfif = new Uint8Array([255,224,0,16,74,70,73,70,0,1,1,1,1,44,1,44,0,0]);
    return new Blob([bytes.subarray(0, 2), jfif, bytes.subarray(2)], { type: blob.type });
  }

  // PNG pHYs chunk, 11811 pixels/metre on each axis, including the fixed CRC.
  const density = new Uint8Array([0,0,0,9,112,72,89,115,0,0,46,35,0,0,46,35,1,120,165,63,118]);
  const view = new DataView(bytes.buffer);
  let offset = 33; // Signature and IHDR
  while (offset + 12 <= bytes.length) {
    const type = view.getUint32(offset + 4);
    if (type === 0x70485973 || type === 0x49444154) {
      const end = type === 0x70485973 ? offset + 12 + view.getUint32(offset) : offset;
      return new Blob([bytes.subarray(0, offset), density, bytes.subarray(end)], { type: blob.type });
    }
    offset += 12 + view.getUint32(offset);
  }
  throw new Error("Could not prepare a printable PNG.");
}

async function encode(canvas: HTMLCanvasElement, format: PhotoFormat, quality: number) {
  const type = format === "jpg" ? "image/jpeg" : "image/png";
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
  if (!blob || blob.type !== type) throw new Error("Could not export this format. Try another browser.");
  return withPrintDensity(blob);
}

export async function exportPhoto(canvas: HTMLCanvasElement, format: PhotoFormat, targetKb?: number, quality = 0.98) {
  const full = await encode(canvas, format, quality);
  if (targetKb === undefined) return full;
  const limit = targetKb * 1024;
  if (full.size <= limit) return full;

  // Search JPEG quality or PNG palette size while keeping the exact print dimensions.
  let candidate: (value: number) => Promise<Blob>;
  if (format === "jpg") {
    candidate = quality => encode(canvas, format, quality / 100);
  } else {
    const { default: png } = await import("upng-js");
    const { width, height } = canvas;
    const pixels = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
    candidate = async colors => {
      await new Promise(resolve => setTimeout(resolve, 0));
      const buffer = png.encode([pixels.slice().buffer], width, height, colors);
      return withPrintDensity(new Blob([buffer], { type: "image/png" }));
    };
  }
  let low = format === "jpg" ? 1 : 2;
  let high = format === "jpg" ? 97 : 256;
  let best: Blob | undefined;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const blob = await candidate(mid);
    if (blob.size <= limit) {
      best = blob;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (!best) throw new Error("This limit is too small for the selected dimensions. Increase the KB limit or try JPG.");
  return best;
}

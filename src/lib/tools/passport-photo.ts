export const PHOTO_SIZES = [
  { name: "Indian Passport / Aadhaar / Visa", size: "3.5 × 4.5 cm", width: 413, height: 531 },
  { name: "PAN Card", size: "2.5 × 3.5 cm", width: 295, height: 413 },
  { name: "2 × 2 inch", size: "5.08 × 5.08 cm", width: 600, height: 600 },
];

export const SHEETS = [
  { name: "4×6 inch", width: 1200, height: 1800 },
  { name: "A4", width: 2480, height: 3508 },
];

type Size = { width: number; height: number };
export const centered = { x: 0, y: 0, zoom: 1 };

export function placement(source: Size, frame: Size, crop: typeof centered) {
  const scale = crop.zoom * Math.max(frame.width / source.width, frame.height / source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  const bound = (value: number, excess: number) => Math.max(-excess / 2, Math.min(value, excess / 2));
  const x = bound(crop.x, Math.max(0, width - frame.width));
  const y = bound(crop.y, Math.max(0, height - frame.height));
  return { width, height, x, y, zoom: crop.zoom };
}

export function sheetLayout(photo: Size, sheet: Size) {
  function axis(length: number, tile: number) {
    const count = Math.floor(length / tile);
    const gap = Math.min(24, Math.floor((length - count * tile) / (count + 1)));
    const offset = Math.floor((length - count * tile - (count - 1) * gap) / 2);
    return Array.from({ length: count }, (_, i) => offset + i * (tile + gap));
  }
  const xs = axis(sheet.width, photo.width);
  return axis(sheet.height, photo.height).flatMap(y => xs.map(x => ({ x, y })));
}

export function canvasFor({ width, height }: Size) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function makeSheet(photo: HTMLCanvasElement, sheet: Size) {
  const canvas = canvasFor(sheet);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.strokeStyle = "#b8b8b8";
  for (const { x, y } of sheetLayout(photo, sheet)) {
    ctx.drawImage(photo, x, y);
    ctx.strokeRect(x + 0.5, y + 0.5, photo.width - 1, photo.height - 1);
  }
  return canvas;
}

// Flood from the top corners, leaving similarly colored areas inside the subject intact.
export function clearPlainBackdrop({ data, width, height }: ImageData, tolerance: number) {
  const queue = new Int32Array(width * height);
  const seen = new Uint8Array(queue.length);
  let head = 0, tail = 0;
  function visit(pixel: number) {
    if (seen[pixel]) return;
    seen[pixel] = 1;
    const i = pixel * 4;
    const matches = (ref: number) =>
      Math.abs(data[i] - data[ref]) <= tolerance &&
      Math.abs(data[i + 1] - data[ref + 1]) <= tolerance &&
      Math.abs(data[i + 2] - data[ref + 2]) <= tolerance;
    if (data[i + 3] && !matches(0) && !matches((width - 1) * 4)) return;
    data[i + 3] = 0;
    queue[tail++] = pixel;
  }
  visit(0);
  visit(width - 1);
  while (head < tail) {
    const p = queue[head++];
    if (p % width) visit(p - 1);
    if (p % width < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p + width < queue.length) visit(p + width);
  }
}

export interface BrushStroke {
  action: "Erase" | "Restore";
  diameter: number;
  points: { x: number; y: number }[];
}

// Store strokes relative to the source so crop, zoom and print size can change later.
function applyStrokes(ctx: CanvasRenderingContext2D, original: ImageBitmap, strokes: BrushStroke[],
  left: number, top: number, width: number, height: number) {
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  const pattern = ctx.createPattern(original, "no-repeat")!;
  pattern.setTransform(new DOMMatrix().translate(left, top).scale(width / original.width, height / original.height));
  for (const { action, diameter, points } of strokes) {
    ctx.globalCompositeOperation = action === "Erase" ? "destination-out" : "source-over";
    ctx.strokeStyle = action === "Erase" ? "#000" : pattern;
    ctx.lineWidth = diameter * width;
    ctx.beginPath();
    const first = points[0];
    if (points.length === 1) {
      ctx.fillStyle = ctx.strokeStyle;
      ctx.arc(left + first.x * width, top + first.y * height, ctx.lineWidth / 2, 0, 2 * Math.PI);
      ctx.fill();
      continue;
    }
    ctx.moveTo(left + first.x * width, top + first.y * height);
    for (const p of points) ctx.lineTo(left + p.x * width, top + p.y * height);
    ctx.stroke();
  }
  ctx.restore();
}

export interface PhotoSettings {
  crop: typeof centered;
  background: string;
  plain: boolean;
  tolerance: number;
  brightness: number;
  contrast: number;
  stamp: string;
  edits?: { original: ImageBitmap; strokes: BrushStroke[] };
}

export function renderPhoto(canvas: HTMLCanvasElement, image: ImageBitmap, settings: PhotoSettings) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const { width, height } = canvas;
  const rect = placement(image, canvas, settings.crop);
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  const left = (width - rect.width) / 2 + rect.x;
  const top = (height - rect.height) / 2 + rect.y;
  ctx.drawImage(image, left, top, rect.width, rect.height);
  if (settings.edits?.strokes.length) {
    applyStrokes(ctx, settings.edits.original, settings.edits.strokes, left, top, rect.width, rect.height);
  }
  if (settings.plain || settings.brightness !== 100 || settings.contrast !== 100) {
    const pixels = ctx.getImageData(0, 0, width, height);
    if (settings.plain) clearPlainBackdrop(pixels, settings.tolerance);
    const { data } = pixels;
    for (let i = 0; i < data.length; i += 4) {
      for (let c = i; c < i + 3; c++) {
        data[c] = (data[c] * settings.brightness / 100 - 128) * settings.contrast / 100 + 128;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = settings.background;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";
  if (settings.stamp) {
    const strip = Math.round(height * 0.1);
    ctx.fillStyle = "white";
    ctx.fillRect(0, height - strip, width, strip);
    ctx.fillStyle = "#111";
    ctx.font = "bold " + Math.round(width * 0.05) + "px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(settings.stamp, width / 2, height - strip / 2, width - 16);
  }
}

import { exportPhoto } from "./passport-export";

export type DocumentKind = "photo" | "signature";
export type Limits = { width: number; height: number; min: number; max: number };
type Exam = {
  name: string;
  source?: string;
  photo: Limits | null;
  signature: Limits;
  photoHint: string;
  signatureHint: string;
};

const photo = { width: 413, height: 531, min: 10, max: 200 };
const signature = { width: 600, height: 200, min: 10, max: 100 };
const scanHint = "Use a clear scan. Keep all strokes visible inside the frame.";

// Dimensions are editable starting points. The source links describe the actual upload rules.
export const exams: Exam[] = [
  {
    name: "Custom / Other",
    photo: { ...photo, min: 0 },
    signature: { ...signature, min: 0 },
    photoHint: "Use the dimensions and file size from your application form.",
    signatureHint: scanHint,
  },
  {
    name: "SSC CGL 2026",
    source: "https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf#page=52",
    photo: null,
    signature: { width: 708, height: 236, min: 10, max: 20 },
    photoHint: "SSC CGL requires a live photo in the application portal. A resized file cannot replace that step.",
    signatureHint: "The suggested size is approximately 6 × 2 cm at 300 DPI. Keep the signature clear and legible.",
  },
  {
    name: "UPSC",
    source: "https://upsconline.nic.in/ngrp/assets/PDF/instruction-photo-signature-upload-upsc.pdf",
    photo: { ...photo, min: 20 },
    signature: { width: 450, height: 450, min: 20, max: 100 },
    photoHint: "Use a recent, clear portrait. Check face coverage and any live photo step in your form.",
    signatureHint: "Check your notice for the required number of signatures. The suggested square fits a scan with three signatures stacked vertically.",
  },
  {
    name: "JEE Main 2026",
    source: "https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2025/11/202511021649722475.pdf#page=10",
    photo, signature,
    photoHint: "Use a recent color passport photo on white. Complete the live photo step separately.",
    signatureHint: scanHint,
  },
  {
    name: "NEET UG 2026",
    source: "https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf#page=21",
    photo, signature,
    photoHint: "Use a recent passport photo with a white background. Complete live capture on the portal.",
    signatureHint: scanHint,
  },
];

export function validateLimits({ width, height, min, max }: Limits) {
  if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= 4096)) {
    return "Enter whole dimensions between 1 and 4,096 pixels.";
  }
  if (width * height > 8_000_000) return "Use up to 8 megapixels for the output.";
  if (![min, max].every(Number.isInteger) || min < 0 || max < 1 || min > max || max > 10240) {
    return "Use whole KB values with 0 ≤ minimum ≤ maximum and a maximum of 1–10,240 KB.";
  }
}

export const initialCrop = { x: 0, y: 0, zoom: 1, fit: true };

export function layout(source: { width: number; height: number }, frame: Limits, crop: typeof initialCrop) {
  const scale = (crop.fit ? Math.min : Math.max)(frame.width / source.width, frame.height / source.height) * crop.zoom;
  const width = source.width * scale, height = source.height * scale;
  // Fit leaves white margins. Fill crops the excess. Panning never stretches the source.
  return {
    width, height,
    left: (frame.width - width) / 2 + crop.x * Math.abs(frame.width - width) / 2,
    top: (frame.height - height) / 2 + crop.y * Math.abs(frame.height - height) / 2,
  };
}

export function drawExamImage(canvas: HTMLCanvasElement, source: ImageBitmap, limits: Limits, crop: typeof initialCrop) {
  const ctx = canvas.getContext("2d")!;
  const rect = layout(source, limits, crop);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, rect.left, rect.top, rect.width, rect.height);
}

// A very small, simple signature may fall below a portal's minimum even at
// full quality. Optional JPEG comment segments add bytes without altering pixels.
export function includeMinimum(blob: Blob, min: number, max: number) {
  let remaining = min * 1024 - blob.size;
  if (remaining <= 0) return blob;
  if (remaining < 4 && blob.size + 4 > max * 1024) {
    throw new Error("Allow a wider KB range for this image.");
  }
  // Insert just before the end-of-image marker, leaving the JFIF header intact.
  const parts: BlobPart[] = [blob.slice(0, -2)];
  while (remaining > 0) {
    const size = Math.min(65537, remaining > 65537 ? remaining - 4 : Math.max(4, remaining));
    const comment = new Uint8Array(size).fill(32);
    comment.set([0xff, 0xfe, (size - 2) >> 8, (size - 2) & 255]);
    parts.push(comment);
    remaining -= size;
  }
  parts.push(blob.slice(-2));
  return new Blob(parts, { type: "image/jpeg" });
}

export async function prepareJpeg(canvas: HTMLCanvasElement, { min, max }: Limits) {
  const compressed = await exportPhoto(canvas, "jpg", max);
  if (compressed.size >= min * 1024) return compressed;
  const full = await exportPhoto(canvas, "jpg", undefined, 1);
  return full.size <= max * 1024 ? full : compressed;
}

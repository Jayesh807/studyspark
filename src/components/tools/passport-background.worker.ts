import { removeBackground } from "@imgly/background-removal";
import { isolatePortrait, type PortraitFocus } from "../../lib/tools/portrait-mask";

export type BackgroundJob = { file: Blob; width: number; height: number; focus: PortraitFocus };
export type BackgroundUpdate =
  | { type: "progress"; message: string }
  | { type: "done"; bitmap: ImageBitmap }
  | { type: "error" };

function report(update: BackgroundUpdate) {
  self.postMessage(update, { transfer: update.type === "done" ? [update.bitmap] : [] });
}

async function prepare({ file, width, height }: BackgroundJob) {
  const scale = 2048 / Math.max(width, height);
  if (scale >= 1) return file;

  const bitmap = await createImageBitmap(file, {
    resizeWidth: Math.max(1, Math.round(width * scale)),
    resizeHeight: Math.max(1, Math.round(height * scale)),
    resizeQuality: "high",
  });
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
    return await canvas.convertToBlob();
  } finally {
    bitmap.close();
  }
}

self.onmessage = async ({ data }: MessageEvent<BackgroundJob>) => {
  try {
    const photo = await prepare(data);
    const result = await removeBackground(photo, {
      model: "isnet_fp16",
      output: { format: "image/png" },
      progress(key, done, total) {
        let message = "Removing background…";
        if (key.startsWith("fetch:") && total) {
          const file = key.includes("isnet") ? "model" : "runtime";
          message = `Loading ${file}… ${Math.round(done / total * 100)}%`;
        } else if (key === "compute:mask" || key === "compute:encode") {
          message = "Finishing photo…";
        }
        report({ type: "progress", message });
      },
    });
    report({ type: "progress", message: "Cleaning up stray objects…" });
    const bitmap = await createImageBitmap(result);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (!isolatePortrait(pixels, data.focus)) throw new Error("No foreground detected.");
    ctx.putImageData(pixels, 0, 0);
    report({ type: "done", bitmap: canvas.transferToImageBitmap() });
  } catch {
    report({ type: "error" });
  }
};

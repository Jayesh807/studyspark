import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFDocument } from "pdf-lib";

export type Sheet = {
  id: number;
  source: File;
  page: number;
  turn: number;
  thumb: string;
};
export function ranges(input: string, count: number) {
  if (!input.trim()) return [Array.from({ length: count }, (_, i) => i)];
  const seen = new Set<number>();
  return input.split(",").map((part) => {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw Error("Use page numbers or ranges, for example 1-3, 5.");
    const start = Number(match[1]),
      end = Number(match[2] ?? start);
    if (start < 1 || end < start || end > count)
      throw Error("Choose ascending ranges within pages 1 to " + count + ".");
    return Array.from({ length: end - start + 1 }, (_, i) => {
      const n = start + i - 1;
      if (seen.has(n)) throw Error("Each page can only be selected once.");
      seen.add(n);
      return n;
    });
  });
}

async function open(file: File) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  return pdf.getDocument({ data: await file.arrayBuffer() }).promise;
}

async function raster(
  doc: PDFDocumentProxy,
  index: number,
  turn: number,
  size: number,
  type: string,
) {
  const page = await doc.getPage(index + 1);
  const rotation = (page.rotate + turn) % 360;
  const box = page.getViewport({ scale: 1, rotation });
  const viewport = page.getViewport({
    scale: size / Math.max(box.width, box.height),
    rotation,
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  try {
    await page.render({ canvas, viewport, background: "white" }).promise;
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(Error("Could not encode page.")),
        type,
        0.93,
      ),
    );
  } finally {
    canvas.width = 0;
    page.cleanup();
  }
}

let serial = 0;
export async function previewFiles(
  files: File[],
  available: number,
  progress: (s: string) => void,
  signal: AbortSignal,
) {
  const added: Sheet[] = [];
  try {
    for (const file of files) {
      signal.throwIfAborted();
      if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf")
        throw Error("Choose PDF files only.");
      progress("Opening " + file.name);
      const doc = await open(file).catch(() => {
        throw Error(
          "Cannot open " + file.name + ". Choose a valid, unlocked PDF.",
        );
      });
      try {
        if (doc.numPages > available - added.length)
          throw Error("Choose up to 200 pages in total.");
        for (let page = 0; page < doc.numPages; page++) {
          signal.throwIfAborted();
          progress(
            "Previewing " +
              file.name +
              " · " +
              (page + 1) +
              " / " +
              doc.numPages,
          );
          const blob = await raster(doc, page, 0, 300, "image/jpeg");
          added.push({
            id: ++serial,
            source: file,
            page,
            turn: 0,
            thumb: URL.createObjectURL(blob),
          });
        }
      } finally {
        await doc.destroy();
      }
    }
    signal.throwIfAborted();
    return added;
  } catch (error) {
    added.forEach((s) => URL.revokeObjectURL(s.thumb));
    throw error;
  }
}

export async function exportPages(
  groups: Sheet[][],
  format: string,
  progress: (s: string) => void,
  signal: AbortSignal,
) {
  const entries: Record<string, Uint8Array> = {};
  const sources = new Map<File, PDFDocument>();
  const readers = new Map<File, PDFDocumentProxy>();
  let bytes = 0;
  function add(name: string, data: Uint8Array) {
    bytes += data.length;
    if (bytes > 180 * 1024 * 1024)
      throw Error("Output exceeds 180 MB. Export smaller ranges.");
    entries[name] = data;
  }
  try {
    if (format === "jpg" || format === "png") {
      const pages = groups.flat();
      for (const [i, s] of pages.entries()) {
        signal.throwIfAborted();
        progress("Rendering image " + (i + 1) + " / " + pages.length);
        if (!readers.has(s.source)) readers.set(s.source, await open(s.source));
        const blob = await raster(
          readers.get(s.source)!,
          s.page,
          s.turn,
          2400,
          format === "jpg" ? "image/jpeg" : "image/png",
        );
        add(
          "page-" + String(i + 1).padStart(3, "0") + "." + format,
          new Uint8Array(await blob.arrayBuffer()),
        );
      }
    } else {
      const { PDFDocument, degrees } = await import("pdf-lib");
      for (const [i, group] of groups.entries()) {
        signal.throwIfAborted();
        progress("Building PDF " + (i + 1) + " / " + groups.length);
        const out = await PDFDocument.create();
        // Copy each source once per output to share fonts and preserve selectable text.
        const copied = new Map<number, import("pdf-lib").PDFPage>();
        for (const file of new Set(group.map((s) => s.source))) {
          if (!sources.has(file))
            sources.set(file, await PDFDocument.load(await file.arrayBuffer()));
          const pages = group.filter((s) => s.source === file);
          const clones = await out.copyPages(
            sources.get(file)!,
            pages.map((s) => s.page),
          );
          pages.forEach((s, j) => copied.set(s.id, clones[j]));
        }
        for (const s of group) {
          const page = copied.get(s.id)!;
          page.setRotation(degrees((page.getRotation().angle + s.turn) % 360));
          out.addPage(page);
        }
        add(
          groups.length === 1
            ? "organized.pdf"
            : "part-" + String(i + 1).padStart(3, "0") + ".pdf",
          await out.save(),
        );
      }
    }
    signal.throwIfAborted();
    const names = Object.keys(entries);
    const zip = names.length > 1;
    const data = zip
      ? (await import("fflate")).zipSync(entries, { level: 0 })
      : entries[names[0]];
    const name = zip ? "studysparks-pages.zip" : names[0];
    const type = zip
      ? "application/zip"
      : format === "jpg"
        ? "image/jpeg"
        : format === "png"
          ? "image/png"
          : "application/pdf";
    const url = URL.createObjectURL(new Blob([new Uint8Array(data)], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } finally {
    for (const reader of readers.values()) await reader.destroy();
  }
}

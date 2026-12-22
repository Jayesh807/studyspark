import { describe, expect, it } from "bun:test";
import { centered, clearPlainBackdrop, PHOTO_SIZES, placement, SHEETS, sheetLayout } from "./passport-photo";
import { withPrintDensity } from "./passport-export";

describe("passport photos", () => {
  it("keeps a zoomed photo inside the locked frame even at the drag limits", () => {
    for (const frame of PHOTO_SIZES) {
      for (const zoom of [1, 2, 5]) {
        const rect = placement({ width: 900, height: 1200 }, frame, { ...centered, zoom, x: 9999, y: -9999 });
        expect(rect.width / rect.height).toBeCloseTo(0.75);
        expect(rect.width - Math.abs(rect.x) * 2).toBeCloseTo(frame.width);
        expect(rect.height - Math.abs(rect.y) * 2).toBeCloseTo(frame.height);
      }
    }
  });

  it("tiles whole photos without overlap or clipping", () => {
    for (const [i, sheet] of SHEETS.entries()) {
      for (const [j, frame] of PHOTO_SIZES.entries()) {
        const positions = sheetLayout(frame, sheet);
        expect(positions.length).toBe([[6, 16, 6], [36, 64, 20]][i][j]);
        for (const [index, p] of positions.entries()) {
          expect(p.x >= 0 && p.y >= 0 && p.x + frame.width <= sheet.width && p.y + frame.height <= sheet.height).toBe(true);
          expect(positions.slice(0, index).every(q =>
            Math.abs(p.x - q.x) >= frame.width || Math.abs(p.y - q.y) >= frame.height
          )).toBe(true);
        }
      }
    }
  });

  it("clears the connected background and preserves an enclosed matching color", () => {
    const data = new Uint8ClampedArray(5 * 5 * 4).fill(255);
    for (const p of [6, 7, 8, 11, 13, 16, 17, 18]) data[p * 4] = 0;
    clearPlainBackdrop({ data, width: 5, height: 5 } as ImageData, 10);
    expect(data[3]).toBe(0);
    expect(data[12 * 4 + 3]).toBe(255);
  });

  it("sets JFIF density to 300 pixels per inch without duplicating the header", async () => {
    const input = new Blob([new Uint8Array([255, 216, 255, 217])], { type: "image/jpeg" });
    const tagged = await withPrintDensity(input);
    const second = await withPrintDensity(tagged);
    expect(second.size).toBe(tagged.size);
    const view = new DataView(await second.arrayBuffer());
    expect(view.getUint8(13)).toBe(1);
    expect(view.getUint16(14)).toBe(300);
    expect(view.getUint16(16)).toBe(300);
  });
});

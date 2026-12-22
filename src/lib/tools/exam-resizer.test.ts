import { describe, expect, it } from "bun:test";
import { exams, includeMinimum, initialCrop, layout, validateLimits } from "./exam-resizer";

describe("exam form resizer", () => {
  it("uses valid photo and signature ranges and flags live capture", () => {
    for (const exam of exams) {
      expect(validateLimits(exam.signature)).toBeUndefined();
      if (exam.photo) expect(validateLimits(exam.photo)).toBeUndefined();
    }
    expect(exams.find(e => e.name.startsWith("SSC"))?.photo).toBeNull();
  });

  it("rejects invalid dimensions and reversed or empty ranges", () => {
    const defaults = exams[0].signature;
    for (const invalid of [{ min: 101 }, { max: 0 }, { width: NaN }, { width: 1.2 }, { width: 4000, height: 4000 }]) {
      expect(validateLimits({ ...defaults, ...invalid })).toBeTruthy();
    }
  });

  it("fits or crops without stretching the source", () => {
    const source = { width: 900, height: 300 };
    const frame = { width: 300, height: 300, min: 0, max: 50 };
    expect(layout(source, frame, initialCrop)).toEqual({ width: 300, height: 100, left: 0, top: 100 });
    expect(layout(source, frame, { ...initialCrop, fit: false, x: 1 })).toEqual({ width: 900, height: 300, left: 0, top: 0 });
  });

  it("keeps JPEG markers intact when adding optional metadata across multiple segments", async () => {
    const input = new Blob([new Uint8Array([255, 216, 255, 217])], { type: "image/jpeg" });
    expect(includeMinimum(input, 0, 10)).toBe(input);
    const output = includeMinimum(input, 130, 131);
    expect(output.size).toBe(130 * 1024);
    const view = new DataView(await output.arrayBuffer());
    expect(view.getUint16(0)).toBe(0xffd8);
    let offset = 2;
    while (view.getUint16(offset) === 0xfffe) offset += 2 + view.getUint16(offset + 2);
    expect(offset).toBe(output.size - 2);
    expect(view.getUint16(offset)).toBe(0xffd9);
  });
});

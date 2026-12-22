import { describe, expect, it } from "bun:test";
import { isolatePortrait } from "./portrait-mask";

describe("portrait cleanup", () => {
  const focus = { x: 0.5, y: 0.4, width: 0.5, height: 1 };
  function mask() {
    const width = 60, height = 40;
    const data = new Uint8ClampedArray(width * height * 4);
    function fill(left: number, right: number, top: number, bottom: number, alpha: number) {
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) data[4 * (y * width + x) + 3] = alpha;
      }
    }
    return {
      pixels: { width, height, data } as ImageData,
      fill,
      alpha: (x: number, y: number) => data[4 * (y * width + x) + 3],
    };
  }

  it("keeps the framed portrait over a larger object and preserves hair against a faint shadow", () => {
    const { pixels, fill, alpha } = mask();
    fill(0, 18, 2, 39, 255);
    fill(24, 36, 10, 31, 255);
    fill(18, 24, 15, 17, 20);
    fill(36, 37, 11, 30, 32);
    fill(52, 56, 10, 16, 8);
    expect(isolatePortrait(pixels, focus)).toBe(true);
    expect(alpha(30, 17)).toBe(255);
    expect(alpha(36, 14)).toBe(32);
    expect(alpha(20, 16)).toBe(0);
    expect(alpha(10, 17)).toBe(0);
    expect(alpha(55, 12)).toBe(0);
  });

  it("follows an off-center crop", () => {
    const { pixels, fill, alpha } = mask();
    fill(0, 18, 2, 39, 255);
    fill(24, 36, 10, 31, 255);
    isolatePortrait(pixels, { ...focus, x: 0.15 });
    expect(alpha(30, 17)).toBe(0);
    expect(alpha(10, 17)).toBe(255);
  });

  it("reports a missing subject instead of returning a blank photo", () => {
    expect(isolatePortrait(mask().pixels, focus)).toBe(false);
  });
});

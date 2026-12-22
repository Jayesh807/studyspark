import { describe, expect, it } from "bun:test";
import {
  MAX_IMAGE_FILE_SIZE_BYTES,
  formatFileSize,
  isSupportedImageFile,
  stripFileExtension,
  validateImageFile,
} from "./image-converter";

describe("image converter utilities", () => {
  it("formats file sizes cleanly", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5.00 MB");
  });

  it("strips file extensions safely", () => {
    expect(stripFileExtension("notes.page.png")).toBe("notes.page");
    expect(stripFileExtension("diagram")).toBe("diagram");
  });

  it("accepts supported image formats by MIME or extension", () => {
    expect(isSupportedImageFile(new File(["x"], "photo.jpg", { type: "image/jpeg" }))).toBe(true);
    expect(isSupportedImageFile(new File(["x"], "photo.png", { type: "image/png" }))).toBe(true);
    expect(isSupportedImageFile(new File(["x"], "photo.webp", { type: "image/webp" }))).toBe(true);
    expect(isSupportedImageFile(new File(["x"], "photo.webp", { type: "" }))).toBe(true);
    expect(isSupportedImageFile(new File(["x"], "notes.pdf", { type: "application/pdf" }))).toBe(false);
  });

  it("returns clear validation errors for invalid, empty, or oversized files", () => {
    const valid = new File([new Uint8Array(1024)], "scan.png", { type: "image/png" });
    expect(validateImageFile(valid)).toBeNull();

    const empty = new File([], "empty.jpg", { type: "image/jpeg" });
    expect(validateImageFile(empty)).toContain("empty");

    const unsupported = new File(["abc"], "doc.txt", { type: "text/plain" });
    expect(validateImageFile(unsupported)).toContain("not a supported image");

    const oversized = {
      name: "huge.png",
      size: MAX_IMAGE_FILE_SIZE_BYTES + 1,
      type: "image/png",
    } as File;
    expect(validateImageFile(oversized)).toContain("exceeds");
  });
});

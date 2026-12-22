import { describe, expect, it } from "bun:test";
import { compressImageToTargetKb, loadCompressorImage, validateCompressorFile } from "./image-compressor";
import { MAX_IMAGE_FILE_SIZE_BYTES } from "./image-converter";

describe("image compressor", () => {
  it("rejects empty, oversized and disguised files", async () => {
    expect(validateCompressorFile(new File([], "empty.png"))).toContain("empty");
    const huge = new File([new Uint8Array(MAX_IMAGE_FILE_SIZE_BYTES + 1)], "large.webp");
    expect(validateCompressorFile(huge)).toContain("exceeds");
    expect(validateCompressorFile(new File(["x"], "fake.jpg", { type: "image/gif" }))).toContain("not supported");
    await expect(loadCompressorImage(new File(["GIF89a"], "fake.jpg"))).rejects.toThrow("Invalid image data");
  });

  const file = new File([new Uint8Array(1024)], "photo.jpeg", { type: "image/jpeg" });
  const item = {
    id: "test", file, name: file.name, mimeType: file.type, size: file.size,
    width: 32, height: 32, previewUrl: "",
  };
  const options = { format: "jpg", targetKb: 1, allowDownscale: true } as const;

  it("keeps the original bytes at the exact limit for matching formats", async () => {
    const result = await compressImageToTargetKb(item, options);
    URL.revokeObjectURL(result.url);
    expect(result.blob).toBe(file);
    expect(result.hitTarget).toBe(true);
    expect(result.filename).toBe("photo-1kb.jpg");
  });

  it("rejects invalid limits instead of silently increasing the target", async () => {
    for (const targetKb of [0, -1, 1.5, NaN, 10241]) {
      await expect(compressImageToTargetKb(item, { ...options, targetKb })).rejects.toThrow("whole number");
    }
  });
});

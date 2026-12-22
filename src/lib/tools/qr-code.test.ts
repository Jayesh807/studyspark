import { describe, expect, it } from "bun:test";
import { buildPayload, contrastWarning, createPattern, initialFields } from "./qr-code";

describe("QR generator", () => {
  it("keeps UPI query parameters distinct and omits unset optional fields", () => {
    const fields = { ...initialFields, upi: "student@upi", name: "A & B" };
    expect(buildPayload("upi", fields).value).toBe("upi://pay?pa=student%40upi&pn=A%20%26%20B&cu=INR");
    const value = buildPayload("upi", { ...fields, amount: "25.50", note: "A+B #1" }).value!;
    expect(value).toBe("upi://pay?pa=student%40upi&pn=A%20%26%20B&am=25.50&tn=A%2BB%20%231&cu=INR");
    for (const amount of ["0", "-1", "1e3", "0.001"]) {
      expect(buildPayload("upi", { ...fields, amount }).error).toBeTruthy();
    }
    expect(buildPayload("upi", { ...fields, upi: "x@@upi" }).error).toBeTruthy();
  });

  it("normalizes international numbers and encodes the WhatsApp message", () => {
    const fields = { ...initialFields, phone: "98765-43210", message: "Hello & bye" };
    expect(buildPayload("whatsapp", fields).value!).toBe("https://wa.me/919876543210?text=Hello%20%26%20bye");
    expect(buildPayload("whatsapp", { ...fields, country: "0" }).error).toBeTruthy();
  });

  it("preserves Unicode text, rejects malformed HTTP links and handles capacity limits", () => {
    const text = "नमस्ते\nStudySparks ✨";
    expect(buildPayload("text", { ...initialFields, text }).value!).toBe(text);
    expect(buildPayload("text", { ...initialFields, text: "https://" }).error).toBeTruthy();
    expect(() => createPattern("a".repeat(3000), "H", true)).toThrow();
  });

  it("warns about low contrast and reserves four modules on every side by default", () => {
    expect(contrastWarning("#fafafa", "#ffffff")).toBeTruthy();
    expect(contrastWarning("#111111", "#ffffff")).toBeUndefined();
    expect(createPattern("test", "M", true).extent - createPattern("test", "M", false).extent).toBe(8);
    for (const kind of ["upi", "text", "whatsapp"] as const) {
      expect(buildPayload(kind, initialFields).error).toBeTruthy();
    }
  });

  it("applies decorative shapes only to the data modules", () => {
    const square = createPattern("test", "M", true);
    const dots = createPattern("test", "M", true, "Dots");
    const rounded = createPattern("test", "M", true, "Rounded");
    expect(square.accents).toBe("");
    expect(dots.path).toBe(rounded.path);
    expect(dots.path).toContain("M4 4h7v1H4z");
    expect(dots.accents).not.toBe(rounded.accents);
    const count = (path: string) => [...path.matchAll(/h(\d+)v1/g)]
      .reduce((total, match) => total + Number(match[1]), 0);
    expect(count(dots.path) + dots.accents.split("M").length - 1).toBe(count(square.path));
  });
});

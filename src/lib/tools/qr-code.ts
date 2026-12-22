import QRCode from "qrcode";

export type QrKind = "upi" | "text" | "whatsapp";
export type Level = "L" | "M" | "Q" | "H";

export const initialFields = {
  upi: "", name: "", amount: "", note: "",
  text: "", country: "+91", phone: "", message: "",
};
export type Fields = typeof initialFields;

type Payload = { value: string; error?: never } | { error: string; value?: never };

export function buildPayload(kind: QrKind, fields: Fields): Payload {
  switch (kind) {
    case "upi": {
      const id = fields.upi.trim();
      const name = fields.name.trim();
      const amount = fields.amount.trim();
      if (!id) return { error: "Enter a UPI ID and payee name to start." };
      if (!/^[a-z0-9][a-z0-9._-]*@[a-z0-9][a-z0-9.-]*$/i.test(id)) {
        return { error: "Use a UPI ID in the form name@handle." };
      }
      if (!name) return { error: "Enter the payee name." };
      if (amount && (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0)) {
        return { error: "Enter a positive INR amount with up to two decimal places." };
      }
      // Encode spaces as %20 for payment apps that interpret '+' literally.
      const params = new URLSearchParams({ pa: id, pn: name });
      if (amount) params.set("am", amount);
      if (fields.note.trim()) params.set("tn", fields.note.trim());
      params.set("cu", "INR");
      return { value: "upi://pay?" + params.toString().replaceAll("+", "%20") };
    }
    case "whatsapp": {
      const code = fields.country.trim().replace(/^\+/, "");
      const number = fields.phone.replace(/[\s().-]/g, "");
      if (!/^[1-9]\d{0,2}$/.test(code)) return { error: "Enter a country code such as +91." };
      if (!/^\d{6,14}$/.test(number) || code.length + number.length > 15) {
        return { error: "Enter the phone number without the country code." };
      }
      const message = fields.message ? "?text=" + encodeURIComponent(fields.message) : "";
      return { value: "https://wa.me/" + code + number + message };
    }
    case "text": {
      if (!fields.text.trim()) return { error: "Enter a link or some text to start." };
      if (/^https?:/i.test(fields.text.trim())) {
        if (!/^https?:\/\/\S+$/i.test(fields.text.trim()) || !URL.canParse(fields.text.trim())) {
          return { error: "Check the website address, including the domain." };
        }
        return { value: fields.text.trim() };
      }
      return { value: fields.text };
    }
  }
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastWarning(foreground: string, background: string) {
  const dark = luminance(foreground), light = luminance(background);
  if ((Math.max(dark, light) + 0.05) / (Math.min(dark, light) + 0.05) < 4.5) {
    return "Low contrast. Try a darker code and lighter background.";
  }
  if (dark > light) return "Inverted colors may be harder for some cameras to read.";
}

export type ModuleShape = "Square" | "Rounded" | "Dots";

export function createPattern(value: string, level: Level, margin: boolean, shape: ModuleShape = "Square") {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: level });
  const { size, data } = modules;
  const pad = margin ? 4 : 0;
  // Merge adjacent dark modules into runs. The same vector path drives all exports.
  let path = "";
  let accents = "";
  // Keep alignment, timing, format and finder modules intact for scanners.
  const styled = (x: number, y: number) => shape !== "Square" && !modules.isReserved(y, x);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size;) {
      if (!data[y * size + x]) { x++; continue; }
      if (styled(x, y)) {
        const left = x + pad, top = y + pad;
        accents += shape === "Dots"
          ? `M${left} ${top + 0.5}a.5.5 0 1 0 1 0a.5.5 0 1 0 -1 0z`
          : `M${left + 0.25} ${top}h.5q.25 0 .25 .25v.5q0 .25-.25 .25h-.5q-.25 0-.25-.25v-.5q0-.25 .25-.25z`;
        x++;
        continue;
      }
      const start = x;
      while (x < size && data[y * size + x] && !styled(x, y)) x++;
      path += "M" + (start + pad) + " " + (y + pad) + "h" + (x - start) + "v1H" + (start + pad) + "z";
    }
  }
  return { path, accents, size, pad, extent: size + pad * 2 };
}

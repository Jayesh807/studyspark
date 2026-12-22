// Keep the navigation bundle independent of the editors and long-form copy.
export const toolLinks = {
  textPdf: {
    href: "/tools/text-to-pdf",
    name: "Text to PDF",
    short: "Print notes, Hindi, code and maths",
  },
  converter: {
    href: "/tools/image-to-pdf",
    name: "Image to PDF & Converter",
    short: "Combine pages or change formats",
  },
  compressor: {
    href: "/tools/image-compressor",
    name: "Image Compressor",
    short: "Reduce an image to a KB limit",
  },
  passport: {
    href: "/tools/passport-photo-maker",
    name: "Passport Photo Maker",
    short: "Crop portraits and print photo sheets",
  },
  qr: {
    href: "/tools/qr-code-generator",
    name: "QR Code Generator",
    short: "UPI, links, text and WhatsApp",
  },
  exam: {
    href: "/tools/exam-photo-signature-resizer",
    name: "Exam Photo & Signature Resizer",
    short: "Set pixel dimensions and KB limits",
  },
  pdfKit: {
    href: "/tools/pdf-toolkit",
    name: "PDF Toolkit",
    short: "Merge, split and organize PDF pages",
  },
  grades: {
    href: "/tools/cgpa-calculator",
    name: "CGPA & SGPA Calculator",
    short: "Grades, percentages and attendance",
  },
} as const;

export type FreeToolId = keyof typeof toolLinks;
export const freeToolIds = Object.keys(toolLinks) as FreeToolId[];

import { Calculator, Files, Camera, FilePenLine, FileText, Gauge, ImageIcon, QrCode } from "lucide-react";

export const toolIcons = {
  pdfKit: { icon: Files, gradient: "from-red-600 to-orange-500" },
  grades: { icon: Calculator, gradient: "from-blue-600 to-indigo-500" },
  textPdf: { icon: FileText, gradient: "from-rose-600 to-pink-500" },
  converter: { icon: ImageIcon, gradient: "from-sky-600 to-cyan-500" },
  compressor: { icon: Gauge, gradient: "from-teal-600 to-emerald-500" },
  passport: { icon: Camera, gradient: "from-violet-600 to-purple-500" },
  qr: { icon: QrCode, gradient: "from-indigo-600 to-blue-500" },
  exam: { icon: FilePenLine, gradient: "from-orange-600 to-amber-500" },
};

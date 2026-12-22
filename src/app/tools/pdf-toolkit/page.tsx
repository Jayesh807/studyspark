import PdfToolkit from "@/components/tools/pdf-toolkit";
import { PublicTool, toolMetadata } from "../public-tool";

export const metadata = toolMetadata("pdfKit");

export default function Page() {
  return (
    <PublicTool id="pdfKit">
      <PdfToolkit />
    </PublicTool>
  );
}

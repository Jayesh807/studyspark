import { PublicTool, toolMetadata } from "../public-tool";
import Editor from "./editor";

export const metadata = toolMetadata("textPdf");

export default function TextPdfPage() {
  return (
    <PublicTool id="textPdf">
      <Editor />
    </PublicTool>
  );
}

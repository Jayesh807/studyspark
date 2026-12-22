import { QrGeneratorStudio } from "@/components/tools/qr-generator/client";
import { PublicTool, toolMetadata } from "../public-tool";

export const metadata = toolMetadata("qr");

export default function Page() {
  return (
    <PublicTool id="qr">
      <QrGeneratorStudio />
    </PublicTool>
  );
}

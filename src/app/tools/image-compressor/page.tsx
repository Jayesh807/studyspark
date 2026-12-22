import { ImageCompressorStudio } from "@/components/tools/image-compressor-studio";
import { PublicTool, toolMetadata } from "../public-tool";

export const metadata = toolMetadata("compressor");

export default function Page() {
  return (
    <PublicTool id="compressor">
      <ImageCompressorStudio />
    </PublicTool>
  );
}

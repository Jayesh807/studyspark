import { ImageConverterStudio } from "@/components/tools/image-converter-studio";
import { PublicTool, toolMetadata } from "../public-tool";

export const metadata = toolMetadata("converter");

export default function Page() {
  return (
    <PublicTool id="converter">
      <ImageConverterStudio />
    </PublicTool>
  );
}

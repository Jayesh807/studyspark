import { PassportPhotoStudio } from "@/components/tools/passport-photo-studio";
import { PublicTool, toolMetadata } from "../public-tool";

export const metadata = toolMetadata("passport");

export default function Page() {
  return (
    <PublicTool id="passport">
      <PassportPhotoStudio />
    </PublicTool>
  );
}

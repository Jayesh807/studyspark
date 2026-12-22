import { ExamResizerStudio } from "@/components/tools/exam-resizer-studio";
import { PublicTool, toolMetadata } from "../public-tool";

export const metadata = toolMetadata("exam");

export default function Page() {
  return (
    <PublicTool id="exam">
      <ExamResizerStudio />
    </PublicTool>
  );
}

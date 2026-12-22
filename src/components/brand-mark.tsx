import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <Image
      src="/studysparks-orbit.png"
      unoptimized
      alt=""
      width={192}
      height={192}
      className={cn("size-9 shrink-0 rounded-lg object-contain", className)}
    />
  );
}

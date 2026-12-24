"use client";
import {useBrand} from "./site-content";
import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  const brand = useBrand();
  return (
    <Image
      src={brand.src||"/studysparks-orbit.png"} onError={e=>{if(brand.src)e.currentTarget.src="/studysparks-orbit.png"}}
      unoptimized
      alt={brand.alt||""}
      width={192}
      height={192}
      className={cn("size-9 shrink-0 rounded-lg object-contain", className)}
    />
  );
}

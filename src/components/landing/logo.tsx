"use client";

import { cn } from "@/lib/utils";
import {SiteName} from "@/components/site-content";
import { BrandMark } from "@/components/brand-mark";

interface LogoProps {
  className?: string;
  showWordmark?: boolean;
  onClick?: () => void;
}

export function Logo({ className, showWordmark = true, onClick }: LogoProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex items-center gap-2.5 outline-none",
        onClick && "cursor-pointer",
        className
      )}
      aria-label="StudySpark home"
    >
      <BrandMark />
      {showWordmark && (
        <span className="text-lg font-bold tracking-tight">
          <SiteName>Study <span className="text-gradient">Sparks</span></SiteName>
        </span>
      )}
    </button>
  );
}

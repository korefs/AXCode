import type { ComponentProps } from "react";
import axcMark from "../../../../assets/axc.svg?inline";
import { cn } from "../lib/utils";

export function T3Wordmark({ className, ...props }: ComponentProps<"img">) {
  return (
    <img {...props} src={axcMark} alt="" className={cn("object-contain light:invert", className)} />
  );
}

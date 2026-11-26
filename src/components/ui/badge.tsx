import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant = "draf" | "kritis" | "selesai" | "menunggu" | "netral";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  mono?: boolean;
}

const DOT_CLASSES: Partial<Record<BadgeVariant, string>> = {
  selesai: "bg-status-ok",
  menunggu: "bg-status-warn",
  kritis: "bg-burgundy",
};

export function Badge({
  variant = "draf",
  mono = false,
  className,
  children,
  ...props
}: BadgeProps) {
  const dotClass = DOT_CLASSES[variant];

  return (
    <span
      className={cn(
        "brutal-badge inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-0.5 text-xs font-semibold leading-tight text-ink",
        variant === "draf" ? "bg-surface" : "bg-canvas",
        mono && "font-mono-tabular",
        className
      )}
      {...props}
    >
      {dotClass ? (
        <span
          className={cn("h-1.5 w-1.5 shrink-0", dotClass)}
          aria-hidden="true"
        />
      ) : null}
      <span>{children}</span>
    </span>
  );
}

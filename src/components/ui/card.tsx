import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  surface?: "panel" | "canvas";
  padded?: boolean;
  flat?: boolean;
}

export function Card({
  surface = "canvas",
  padded = false,
  flat = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        flat ? "brutal-panel" : "brutal-card",
        "text-ink",
        surface === "panel" ? "bg-surface" : "bg-canvas",
        padded && "p-6 sm:p-7",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 border-b-2 border-ink px-6 pt-6 pb-4 sm:px-7",
        className
      )}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "font-display text-xl font-bold leading-tight text-ink",
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-sm leading-relaxed text-ink-subtle", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-6 sm:p-7", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink px-6 py-4 sm:px-7",
        className
      )}
      {...props}
    />
  );
}

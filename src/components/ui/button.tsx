import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingLabel?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "brutal-btn-primary bg-burgundy text-on-accent hover:bg-ink hover:text-canvas",
  secondary:
    "brutal-btn-flat bg-surface text-ink hover:bg-ink hover:text-canvas",
  outline:
    "brutal-btn-flat bg-canvas text-ink hover:bg-surface",
  ghost:
    "border-2 border-transparent bg-transparent text-ink hover:border-ink hover:bg-surface transition-colors duration-100 ease-linear disabled:opacity-55 disabled:cursor-not-allowed",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3 py-1.5 text-xs font-semibold gap-1.5",
  md: "min-h-10 px-4 py-2 text-sm font-semibold gap-2",
  lg: "min-h-11 px-5 py-2.5 text-sm font-semibold gap-2",
  icon: "h-9 w-9 p-0 text-sm font-semibold",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      isLoading = false,
      loadingLabel = "Memproses…",
      leftIcon,
      rightIcon,
      disabled,
      type = "button",
      className,
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || isLoading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2
              className="h-3.5 w-3.5 shrink-0 animate-spin"
              aria-hidden="true"
            />
            {size !== "icon" ? <span>{loadingLabel}</span> : null}
          </>
        ) : (
          <>
            {leftIcon ? (
              <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                {leftIcon}
              </span>
            ) : null}
            {children}
            {rightIcon ? (
              <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                {rightIcon}
              </span>
            ) : null}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";

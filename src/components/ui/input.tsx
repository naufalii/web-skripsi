import { AlertCircle, ChevronDown } from "lucide-react";
import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

interface BaseFieldProps {
  label: string;
  helperText?: string;
  errorMessage?: string;
  requiredLabel?: string;
  wrapperClassName?: string;
}

export interface InputProps
  extends InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {
  rightSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      label,
      helperText,
      errorMessage,
      required,
      requiredLabel = "Wajib",
      rightSlot,
      className,
      wrapperClassName,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const messageId = `${inputId}-message`;
    const hasError = Boolean(errorMessage);
    const message = errorMessage ?? helperText;

    return (
      <div className={cn("flex flex-col gap-1.5", wrapperClassName)}>
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor={inputId}
            className="text-xs font-bold text-ink"
          >
            {label}
          </label>
          {required ? (
            <span className="text-xs font-medium text-burgundy">
              {requiredLabel}
            </span>
          ) : null}
        </div>

        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-required={required || undefined}
            aria-invalid={hasError || undefined}
            aria-describedby={message ? messageId : undefined}
            className={cn(
              "brutal-input min-h-10 w-full px-3 py-2 text-sm text-ink placeholder:text-muted",
              (rightSlot || hasError) && "pr-9",
              hasError && "border-burgundy",
              className
            )}
            {...props}
          />
          {hasError ? (
            <span
              className="pointer-events-none absolute right-2.5 inline-flex items-center text-burgundy"
              aria-hidden="true"
            >
              <AlertCircle className="h-4 w-4" />
            </span>
          ) : rightSlot ? (
            <span className="absolute right-2.5 inline-flex items-center text-ink-subtle">
              {rightSlot}
            </span>
          ) : null}
        </div>

        {message ? (
          <p
            id={messageId}
            className={cn(
              "text-xs leading-snug",
              hasError ? "font-semibold text-burgundy" : "text-ink-subtle"
            )}
          >
            {message}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    BaseFieldProps {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      id,
      label,
      helperText,
      errorMessage,
      required,
      requiredLabel = "Wajib",
      className,
      wrapperClassName,
      rows = 4,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    const messageId = `${textareaId}-message`;
    const hasError = Boolean(errorMessage);
    const message = errorMessage ?? helperText;

    return (
      <div className={cn("flex flex-col gap-1.5", wrapperClassName)}>
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor={textareaId}
            className="text-xs font-bold text-ink"
          >
            {label}
          </label>
          {required ? (
            <span className="text-xs font-medium text-burgundy">
              {requiredLabel}
            </span>
          ) : null}
        </div>

        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          required={required}
          aria-required={required || undefined}
          aria-invalid={hasError || undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn(
            "brutal-input min-h-24 w-full resize-y px-3 py-2.5 text-sm leading-relaxed text-ink placeholder:text-muted",
            hasError && "border-burgundy",
            className
          )}
          {...props}
        />

        {message ? (
          <p
            id={messageId}
            className={cn(
              "text-xs leading-snug",
              hasError ? "font-semibold text-burgundy" : "text-ink-subtle"
            )}
          >
            {message}
          </p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = "Textarea";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps
  extends SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {
  options: readonly SelectOption[];
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(
  (
    {
      id,
      label,
      options,
      helperText,
      errorMessage,
      required,
      requiredLabel = "Wajib",
      className,
      wrapperClassName,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const messageId = `${selectId}-message`;
    const hasError = Boolean(errorMessage);
    const message = errorMessage ?? helperText;

    return (
      <div className={cn("flex flex-col gap-1.5", wrapperClassName)}>
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor={selectId}
            className="text-xs font-bold text-ink"
          >
            {label}
          </label>
          {required ? (
            <span className="text-xs font-medium text-burgundy">
              {requiredLabel}
            </span>
          ) : null}
        </div>

        <div className="relative w-full">
          <select
            ref={ref}
            id={selectId}
            required={required}
            aria-required={required || undefined}
            aria-invalid={hasError || undefined}
            aria-describedby={message ? messageId : undefined}
            className={cn(
              "brutal-input min-h-10 w-full appearance-none pr-9 pl-3 py-2 text-sm font-medium text-ink",
              hasError && "border-burgundy",
              className
            )}
            {...props}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-ink"
            aria-hidden="true"
          />
        </div>

        {message ? (
          <p
            id={messageId}
            className={cn(
              "text-xs leading-snug",
              hasError ? "font-semibold text-burgundy" : "text-ink-subtle"
            )}
          >
            {message}
          </p>
        ) : null}
      </div>
    );
  }
);

SelectField.displayName = "SelectField";

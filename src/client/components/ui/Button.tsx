
import type {
  ButtonHTMLAttributes
} from "react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger";

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-on-accent hover:opacity-90",

  secondary:
    "border border-border bg-surface hover:bg-elevated",

  ghost:
    "text-muted hover:bg-elevated hover:text-foreground",

  danger:
    "border border-danger text-danger hover:bg-elevated"
};

export function Button({
  variant = "primary",
  loading = false,
  disabled,
  children,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={[
        "inline-flex min-h-11 items-center",
        "justify-center gap-2 rounded-lg px-4 py-2",
        "text-sm font-semibold transition-colors",
        "disabled:opacity-50",
        variants[variant],
        className
      ].join(" ")}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full
            border-2 border-current border-r-transparent"
        />
      )}

      {children}
    </button>
  );
}

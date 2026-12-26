
import type { HTMLAttributes } from "react";

export function Card({
  children,
  className = "",
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <section
      {...props}
      className={[
        "min-w-0 rounded-xl border border-border",
        "bg-surface p-4 sm:p-5",
        className
      ].join(" ")}
    >
      {children}
    </section>
  );
}

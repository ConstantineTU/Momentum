import type { ComponentProps } from "react";
import { cn } from "../../lib/utils.ts";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(
        // Text stays at 16px on phones: Safari zooms into a field with less.
        "h-11 w-full min-w-0 rounded-full border border-input bg-muted px-4 text-base transition-colors placeholder:text-muted-foreground disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive sm:h-9 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
}

import { Switch as SwitchPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../../lib/utils.ts";

export function Switch({
  className,
  ...props
}: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        // The ::after box makes the target 44px high on phones.
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-input p-0.5 transition-colors after:absolute after:inset-x-0 after:-inset-y-2.5 data-disabled:pointer-events-none data-disabled:opacity-50 data-[state=checked]:bg-primary sm:after:-inset-y-1.5",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="size-5 rounded-full bg-foreground transition-[translate,background-color] data-[state=checked]:translate-x-5 data-[state=checked]:bg-primary-foreground"
      />
    </SwitchPrimitive.Root>
  );
}

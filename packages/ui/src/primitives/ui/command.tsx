import { Command as CommandPrimitive } from "cmdk";
import type { ComponentProps } from "react";
import { cn } from "../../lib/utils.ts";
import { Input } from "./input.tsx";

/** The label names the input. */
export function Command(
  props: ComponentProps<typeof CommandPrimitive> & { label: string },
) {
  return <CommandPrimitive data-slot="command" {...props} />;
}

export function CommandInput({
  "aria-expanded": ariaExpanded = true,
  ...props
}: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <CommandPrimitive.Input asChild {...props}>
      {/* cmdk always reports an open list. Only a prop of the child can correct
          that for a list inside a closed popover. */}
      <Input data-slot="command-input" aria-expanded={ariaExpanded} />
    </CommandPrimitive.Input>
  );
}

/** The label names the list, which cmdk would call "Suggestions". */
export function CommandList({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.List> & { label: string }) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn("max-h-72 overflow-y-auto", className)}
      {...props}
    />
  );
}

export function CommandEmpty({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn("px-3 py-6 text-center text-muted-foreground", className)}
      {...props}
    />
  );
}

export function CommandItem({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-3 select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-accent sm:py-2",
        className,
      )}
      {...props}
    />
  );
}

import { XIcon } from "lucide-react";
import { Dialog as SheetPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../../lib/utils.ts";
import { Button } from "./button.tsx";

export const Sheet = SheetPrimitive.Root;

/** Focus returns here on close. A sheet opened without it leaves focus lost. */
export const SheetTrigger = SheetPrimitive.Trigger;

export function SheetContent({
  className,
  children,
  side,
  closeLabel,
  ...props
}: ComponentProps<typeof SheetPrimitive.Content> & {
  side: "left" | "right" | "top";
  closeLabel: string;
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay
        data-slot="sheet-overlay"
        // A step below the sheet: a page can lift its own buttons in between.
        className="fixed inset-0 z-40 animate-in bg-overlay duration-300 fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
      />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          // Fills the screen of a phone, floats at its side of a wider one.
          "panel fixed inset-0 z-50 flex animate-in flex-col text-sm duration-300 fade-in-0 data-[side=left]:slide-in-from-left-10 data-[side=right]:slide-in-from-right-10 data-[side=top]:slide-in-from-top-10 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[side=left]:data-[state=closed]:slide-out-to-left-10 data-[side=right]:data-[state=closed]:slide-out-to-right-10 data-[side=top]:data-[state=closed]:slide-out-to-top-10 sm:inset-y-4 sm:w-96 sm:rounded-xl sm:data-[side=left]:right-auto sm:data-[side=left]:left-4 sm:data-[side=right]:right-4 sm:data-[side=right]:left-auto sm:data-[side=top]:inset-x-4 sm:data-[side=top]:bottom-auto sm:data-[side=top]:mx-auto sm:data-[side=top]:max-h-11/12 sm:data-[side=top]:w-auto sm:data-[side=top]:max-w-4xl",
          className,
        )}
        {...props}
      >
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
          {children}
        </div>
        <SheetPrimitive.Close asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={closeLabel}
            className="absolute top-4 right-4 sm:top-5 sm:right-5"
          >
            <XIcon />
          </Button>
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

export function SheetTitle({
  className,
  ...props
}: ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      // The padding keeps a long title clear of the close button.
      className={cn("pr-10 text-lg font-semibold", className)}
      {...props}
    />
  );
}

export function SheetDescription({
  className,
  ...props
}: ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  );
}

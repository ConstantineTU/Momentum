import { XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "./button.tsx";

/** The corner button of a dialog and of a sheet: both are a Radix dialog. */
export function PanelClose({ label }: { label: string }) {
  return (
    <DialogPrimitive.Close asChild>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        className="absolute top-4 right-4 sm:top-5 sm:right-5"
      >
        <XIcon />
      </Button>
    </DialogPrimitive.Close>
  );
}

import { Slider as SliderPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../../lib/utils.ts";

export function Slider({
  className,
  "aria-label": ariaLabel,
  "aria-valuetext": ariaValueText,
  ...props
}: ComponentProps<typeof SliderPrimitive.Root> & { "aria-label": string }) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn(
        // The whole height takes the pointer: 44px on phones.
        "relative flex h-11 w-full touch-none items-center select-none data-disabled:pointer-events-none data-disabled:opacity-50 sm:h-5",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="relative h-1 grow overflow-hidden rounded-full bg-input"
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className="absolute h-full bg-primary"
        />
      </SliderPrimitive.Track>
      {/* The thumb is the element with the slider role, so the name and the
          value text belong to it. */}
      <SliderPrimitive.Thumb
        data-slot="slider-thumb"
        aria-label={ariaLabel}
        aria-valuetext={ariaValueText}
        className="block size-4 rounded-full bg-foreground"
      />
    </SliderPrimitive.Root>
  );
}

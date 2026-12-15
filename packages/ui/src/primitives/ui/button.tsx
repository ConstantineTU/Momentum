import type { ComponentProps } from "react";

export function Button(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="rounded-md border px-4 py-2 font-medium"
      {...props}
    />
  );
}

import type { CSSProperties } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export { toast } from "sonner";

// Sonner's stylesheet is outside the cascade layers, so classes cannot restyle
// a toast, but its variables can.
const toasterStyle = {
  "--normal-bg": "var(--popover)",
  "--normal-text": "var(--foreground)",
  "--normal-border": "var(--border)",
  "--border-radius": "var(--corner-lg)",
  fontFamily: "inherit",
} as CSSProperties;

/** The label names the region, which Sonner would call "Notifications". */
export function Toaster(props: ToasterProps & { containerAriaLabel: string }) {
  return (
    <Sonner
      theme="dark"
      style={toasterStyle}
      toastOptions={{ className: "backdrop-blur-lg" }}
      {...props}
    />
  );
}

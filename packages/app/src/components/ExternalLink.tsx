import type { ComponentProps } from "react";
import { useShell } from "../platform/PlatformProvider.tsx";

/** The only way out of the app. The shell decides where the site opens. */
export function ExternalLink({ children, ...props }: ComponentProps<"a">) {
  const { linkTarget } = useShell();
  return (
    <a target={linkTarget} rel="noopener noreferrer" {...props}>
      {children}
    </a>
  );
}

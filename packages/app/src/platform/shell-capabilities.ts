import type { ReactNode } from "react";

/** What differs between the shells. Widgets never ask where they run. */
export interface ShellCapabilities {
  /** Whether a link replaces the page or opens next to it. */
  readonly linkTarget: "_self" | "_blank";
  /** Stands above the widgets. */
  readonly notice?: ReactNode;
}

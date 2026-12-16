import type { widgetVisibility } from "@momentum/core";
import type { ComponentType } from "react";
import { Todolist } from "./todos/Todolist.tsx";

export type WidgetPlace =
  "header-start" | "header-end" | "center" | "footer" | "footer-end";

export interface WidgetDefinition {
  /** Also names the setting that shows and hides the widget. */
  readonly id: keyof typeof widgetVisibility;
  readonly place: WidgetPlace;
  /** Mounted only while the widget is visible. */
  readonly component: ComponentType;
}

/** In the order in which they stand within a place. */
export const widgets: readonly WidgetDefinition[] = [
  { id: "todolist", place: "footer-end", component: Todolist },
];

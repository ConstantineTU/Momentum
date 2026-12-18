import type { widgetVisibility } from "@momentum/core";
import type { ComponentType } from "react";
import { Clock, Today } from "./clock/Clock.tsx";
import { Greeting } from "./greeting/Greeting.tsx";
import { Player } from "./player/Player.tsx";
import { Quote } from "./quote/Quote.tsx";
import { Todolist } from "./todos/Todolist.tsx";
import { Weather } from "./weather/Weather.tsx";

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
  { id: "audio", place: "header-start", component: Player },
  { id: "time", place: "center", component: Clock },
  { id: "date", place: "center", component: Today },
  { id: "greeting", place: "center", component: Greeting },
  { id: "quote", place: "footer", component: Quote },
  { id: "weather", place: "header-end", component: Weather },
  { id: "todolist", place: "footer-end", component: Todolist },
];

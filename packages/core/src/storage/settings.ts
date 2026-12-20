import defaultPlace from "../weather/default-place.json" with { type: "json" };
import { z } from "../zod.ts";
import type { SingleRecord } from "./store.ts";

// Keys and stored values are permanent. To change what a setting accepts, add a
// migration to it.
const setting = <Data>(
  name: string,
  data: z.ZodType<Data>,
  fallback: Data,
): SingleRecord<Data> => ({
  key: `settings/${name}`,
  data,
  fallback,
  migrations: [],
});

const widget = (name: string): SingleRecord<boolean> =>
  setting(`widgets/${name}`, z.boolean(), true);

export const localeSchema = z.enum(["en", "ru"]);
export type Locale = z.infer<typeof localeSchema>;

/**
 * The look of the page: the new one, the new one with the widgets right on the
 * photo, or that of the 2021 version. In this order, which the enum loses: an
 * object puts the key "2021" first.
 */
export const looks = ["new", "clear", "2021"] as const;
export type Look = (typeof looks)[number];
const lookSchema = z.enum(looks);

/** Minutes between automatic changes of the photo, or "off". */
export const autoChangeChoices = ["off", "5", "15", "60"] as const;
export type AutoChange = (typeof autoChangeChoices)[number];

export const maxNameLength = 40;
/** Openverse takes no more. */
export const maxTagsLength = 200;

const placeSchema = z.object({
  id: z.int(),
  latitude: z.number(),
  longitude: z.number(),
  name: z.object({ en: z.string(), ru: z.string() }),
});
export type Place = z.infer<typeof placeSchema>;

// The length limits keep every record far below the 8 KB that browser sync
// allows for one.
export const settings = {
  language: setting("language", localeSchema, "en"),
  look: setting("look", lookSchema, "new"),
  backgroundSource: setting(
    "background-source",
    z.enum(["feed", "own-photos", "openverse"]),
    "feed",
  ),
  photoMotion: setting("photo-motion", z.boolean(), true),
  autoChange: setting("auto-change", z.enum(autoChangeChoices), "off"),
  openverseTags: setting("openverse-tags", z.string().max(maxTagsLength), ""),
  name: setting("name", z.string().max(maxNameLength), ""),
  weatherPlace: setting("weather-place", placeSchema, defaultPlace),
};

export const widgetVisibility = {
  time: widget("time"),
  date: widget("date"),
  greeting: widget("greeting"),
  quote: widget("quote"),
  weather: widget("weather"),
  audio: widget("audio"),
  todolist: widget("todolist"),
};

/** Everything the settings store reads and writes. */
export const settingRecords: readonly SingleRecord<unknown>[] = [
  ...Object.values(settings),
  ...Object.values(widgetVisibility),
];

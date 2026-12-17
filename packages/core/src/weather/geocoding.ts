import type { Locale, Place } from "../storage/settings.ts";
import { z } from "../zod.ts";
import { askOpenMeteo, type Fetch } from "./open-meteo.ts";

const service = "https://geocoding-api.open-meteo.com/v1";

const foundPlaceSchema = z.object({
  id: z.int(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  country: z.string().optional(),
  admin1: z.string().optional(),
});
// Without a match the service leaves the results out.
const answerSchema = z.object({
  results: z.array(foundPlaceSchema).default([]),
});

export interface PlaceSuggestion {
  readonly id: number;
  readonly latitude: number;
  readonly longitude: number;
  /** In the language of the search. */
  readonly name: string;
  readonly locale: Locale;
  /** "Brest, France, Brittany Region" */
  readonly label: string;
}

/** At most five places, or none when nothing has this name. */
export async function findPlaces(
  text: string,
  locale: Locale,
  fetch: Fetch,
): Promise<readonly PlaceSuggestion[]> {
  // An English search finds no Moscow and a wrong Minsk for Cyrillic names.
  const language = /\p{Script=Cyrillic}/u.test(text) ? "ru" : locale;
  const answer = await askOpenMeteo(
    `${service}/search`,
    { name: text.trim(), count: "5", language, format: "json" },
    fetch,
  );
  return answerSchema.parse(answer).results.map((place) => {
    const { name, country, admin1: region, ...rest } = place;
    const parts = new Set([name, country, region].filter(Boolean));
    return { ...rest, name, locale: language, label: [...parts].join(", ") };
  });
}

/**
 * The place to keep. It has its name in both languages, so that the page can
 * change its language without a request.
 */
export async function completePlace(
  suggestion: PlaceSuggestion,
  fetch: Fetch,
): Promise<Place> {
  const { id: placeId, latitude, longitude, name, locale } = suggestion;
  const otherLocale = locale === "ru" ? "en" : "ru";
  const query = { id: String(placeId), language: otherLocale };
  const otherName = await askOpenMeteo(`${service}/get`, query, fetch).then(
    (answer) => foundPlaceSchema.parse(answer).name,
    () => name,
  );
  return {
    id: placeId,
    latitude,
    longitude,
    name:
      locale === "ru"
        ? { en: otherName, ru: name }
        : { en: name, ru: otherName },
  };
}

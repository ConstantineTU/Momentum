import type { Fetch } from "../ports/fetch.ts";
import type { Locale, Place } from "../storage/settings.ts";
import { z } from "../zod.ts";
import { askOpenMeteo } from "./open-meteo.ts";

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
  /** Goes by the found name in both languages for now. */
  readonly place: Place;
  /** The language of that name. */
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
  return answerSchema.parse(answer).results.map((found) => {
    const { name, country, admin1: region, ...rest } = found;
    const parts = new Set([name, country, region].filter(Boolean));
    return {
      place: { ...rest, name: { en: name, ru: name } },
      locale: language,
      label: [...parts].join(", "),
    };
  });
}

/**
 * The place with its name in the other language as well, so that the page can
 * change its language without a request. Without an answer it stays as it is.
 */
export async function completePlace(
  { place, locale }: PlaceSuggestion,
  fetch: Fetch,
): Promise<Place> {
  const otherLocale = locale === "ru" ? "en" : "ru";
  const query = { id: String(place.id), language: otherLocale };
  const otherName = await askOpenMeteo(`${service}/get`, query, fetch)
    .then((answer) => foundPlaceSchema.parse(answer).name)
    .catch(() => place.name[otherLocale]);
  return { ...place, name: { ...place.name, [otherLocale]: otherName } };
}

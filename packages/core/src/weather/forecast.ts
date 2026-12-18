import type { Fetch } from "../ports/fetch.ts";
import type { Place } from "../storage/settings.ts";
import { z } from "../zod.ts";
import { askOpenMeteo } from "./open-meteo.ts";

const answerSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    wind_speed_10m: z.number(),
    weather_code: z.int(),
    is_day: z.union([z.literal(0), z.literal(1)]),
  }),
});

const forecastSchema = z.object({
  placeId: z.int(),
  /** In milliseconds since 1970. */
  fetchedAt: z.int(),
  /** In degrees Celsius. */
  temperature: z.number(),
  /** In percent. */
  humidity: z.number(),
  /** In meters per second. */
  windSpeed: z.number(),
  /** From the table in wmo.ts. */
  code: z.int(),
  isDay: z.boolean(),
});
export type Forecast = z.infer<typeof forecastSchema>;

export async function fetchForecast(
  place: Place,
  fetch: Fetch,
): Promise<Forecast> {
  const query = {
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: Object.keys(answerSchema.shape.current.shape).join(","),
    wind_speed_unit: "ms",
  };
  const answer = await askOpenMeteo(
    "https://api.open-meteo.com/v1/forecast",
    query,
    fetch,
  );
  const { current } = answerSchema.parse(answer);
  return {
    placeId: place.id,
    fetchedAt: Date.now(),
    temperature: current.temperature_2m,
    humidity: current.relative_humidity_2m,
    windSpeed: current.wind_speed_10m,
    code: current.weather_code,
    isDay: current.is_day === 1,
  };
}

/** Where all tabs keep the last forecast. */
export const forecastCacheKey = "cache/forecast";

/** A cache is not the user's data: one that makes no sense is just no cache. */
export const readForecast = (stored: unknown): Forecast | null =>
  forecastSchema.safeParse(stored).data ?? null;

const maxAge = 30 * 60_000;

export function isFresh(
  forecast: Pick<Forecast, "fetchedAt">,
  now: number,
): boolean {
  const age = now - forecast.fetchedAt;
  return age >= 0 && age < maxAge;
}

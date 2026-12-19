import { afterEach, beforeEach, expect, test, vi } from "vitest";
import forecastAnswer from "../../../../e2e/fixtures/open-meteo/forecast.json" with { type: "json" };
import { settings } from "../storage/settings.ts";
import {
  fetchForecast,
  type Forecast,
  isFresh,
  readForecast,
} from "./forecast.ts";

const minsk = settings.weatherPlace.fallback;
const now = Date.UTC(2026, 11, 17, 10, 30);
const minute = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
});
afterEach(() => vi.useRealTimers());

test("the forecast is for the place, with the wind in meters per second", async () => {
  const asked: string[] = [];
  const forecast = await fetchForecast(minsk, async (address) => {
    asked.push(address);
    return { ok: true, status: 200, json: async () => forecastAnswer };
  });

  expect(asked.map(decodeURIComponent)).toEqual([
    "https://api.open-meteo.com/v1/forecast?latitude=53.90019&longitude=27.56653&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day&wind_speed_unit=ms",
  ]);
  expect(forecast).toEqual({
    placeId: 625144,
    fetchedAt: now,
    temperature: 2.7,
    humidity: 94,
    windSpeed: 2.8,
    code: 3,
    isDay: true,
  });
});

test.each([
  { problem: "a refusal", accepted: false, body: forecastAnswer },
  { problem: "an answer without the weather", accepted: true, body: {} },
])("$problem is an error", async ({ accepted, body }) => {
  const fetch = async () => ({
    ok: accepted,
    status: accepted ? 200 : 400,
    json: async () => body,
  });

  await expect(fetchForecast(minsk, fetch)).rejects.toThrow();
});

test.each([
  { age: 0, fresh: true },
  { age: 29 * minute, fresh: true },
  { age: 30 * minute, fresh: false },
  // The clock of the computer was ahead when the forecast came.
  { age: -minute, fresh: false },
])("after $age ms a forecast is fresh: $fresh", ({ age, fresh }) => {
  expect(isFresh({ fetchedAt: now - age }, now)).toBe(fresh);
});

const cached: Forecast = {
  placeId: 625144,
  fetchedAt: now,
  temperature: 2.7,
  humidity: 94,
  windSpeed: 2.8,
  code: 3,
  isDay: true,
};

test("a cache gives back the forecast that was stored", () => {
  expect(readForecast(cached)).toEqual(cached);
  expect(readForecast(undefined)).toBeNull();
});

test.each(Object.keys(cached))(
  "a cache with a wrong %s is no cache",
  (field) => {
    expect(readForecast({ ...cached, [field]: "wrong" })).toBeNull();
  },
);

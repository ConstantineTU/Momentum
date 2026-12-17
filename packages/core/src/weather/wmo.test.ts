import { expect, test } from "vitest";
import { weatherIcon } from "./wmo.ts";

test.each([
  { code: 0, isDay: true, icon: "clear-day" },
  { code: 0, isDay: false, icon: "clear-night" },
  { code: 2, isDay: false, icon: "partly-cloudy-night" },
  { code: 3, isDay: false, icon: "overcast" },
  { code: 61, isDay: true, icon: "rain" },
  { code: 80, isDay: true, icon: "partly-cloudy-day-rain" },
  { code: 86, isDay: false, icon: "partly-cloudy-night-snow" },
  { code: 99, isDay: true, icon: "thunderstorms-hail" },
])("code $code, by day: $isDay, is drawn as $icon", (sample) => {
  expect(weatherIcon(sample.code, sample.isDay)).toBe(sample.icon);
});

test("a code from outside the table has no icon", () => {
  expect(weatherIcon(4, true)).toBeNull();
});

// The list in the documentation of Open-Meteo.
test.each([
  0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77,
  80, 81, 82, 85, 86, 95, 96, 99,
])("code %i has an icon by day and by night", (code) => {
  expect(weatherIcon(code, true)).not.toBeNull();
  expect(weatherIcon(code, false)).not.toBeNull();
});

/** An icon with a sun by day and a moon by night, as the files are named. */
const bySky = (sky: string, fall = "") => ({
  day: `${sky}-day${fall}`,
  night: `${sky}-night${fall}`,
});
const always = (icon: string) => ({ day: icon, night: icon });

/**
 * The weather codes of the World Meteorological Organization that Open-Meteo
 * uses, with their icons. The texts are in the translations, under the codes.
 */
const icons = {
  0: bySky("clear"),
  1: bySky("mostly-clear"),
  2: bySky("partly-cloudy"),
  3: always("overcast"),
  45: always("fog"),
  48: always("fog"),
  51: always("drizzle"),
  53: always("drizzle"),
  55: always("drizzle"),
  56: always("sleet"),
  57: always("sleet"),
  61: always("rain"),
  63: always("rain"),
  65: always("rain"),
  66: always("sleet"),
  67: always("sleet"),
  71: always("snow"),
  73: always("snow"),
  75: always("snow"),
  77: always("snow"),
  80: bySky("partly-cloudy", "-rain"),
  81: bySky("partly-cloudy", "-rain"),
  82: bySky("partly-cloudy", "-rain"),
  85: bySky("partly-cloudy", "-snow"),
  86: bySky("partly-cloudy", "-snow"),
  95: always("thunderstorms-rain"),
  96: always("thunderstorms-hail"),
  99: always("thunderstorms-hail"),
} as const;

export type WeatherCode = keyof typeof icons;

export const weatherCodes = Object.keys(icons).map(Number) as WeatherCode[];

export const isWeatherCode = (code: number): code is WeatherCode =>
  code in icons;

/** The name of the icon, or null for a code from outside the table. */
export const weatherIcon = (code: number, isDay: boolean): string | null =>
  isWeatherCode(code) ? icons[code][isDay ? "day" : "night"] : null;

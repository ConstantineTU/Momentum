import {
  type Forecast,
  formatAge,
  isWeatherCode,
  settings,
  weatherIcon,
} from "@momentum/core";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "../../components/ExternalLink.tsx";
import { useLocale } from "../../i18n/use-locale.ts";
import { useSetting } from "../../platform/PlatformProvider.tsx";
import { CityPicker } from "./CityPicker.tsx";
import { useForecast } from "./use-forecast.ts";

export function Weather() {
  const [translate] = useTranslation();
  const locale = useLocale();
  const place = useSetting(settings.weatherPlace);
  const { forecast, minutesOld, failed } = useForecast(place);

  return (
    <section
      aria-label={translate("widgets.weather")}
      className="flex scrim flex-col gap-2 rounded-xl p-4 text-sm sm:w-72 retro:p-0 retro:text-base retro:sm:w-56"
    >
      <CityPicker place={place} />
      {/* Keeps the place of the forecast while it is on its way. */}
      <div className="flex min-h-20 flex-col gap-2">
        {forecast && <Conditions forecast={forecast} />}
        <div role="status" className="empty:hidden">
          {failed && <p>{translate("weather.offline")}</p>}
          {failed && forecast && (
            <p className="text-muted-foreground">
              {translate("weather.updated", {
                age: formatAge(minutesOld, locale),
              })}
            </p>
          )}
        </div>
      </div>
      {/* The terms of the service ask for these very words. */}
      <ExternalLink
        href="https://open-meteo.com/"
        lang="en"
        className="self-start rounded-sm text-xs text-muted-foreground hover:text-foreground"
      >
        Weather data by Open-Meteo.com
      </ExternalLink>
    </section>
  );
}

function Conditions({ forecast }: { readonly forecast: Forecast }) {
  const [translate] = useTranslation();
  const locale = useLocale();
  const { code, isDay, temperature, windSpeed, humidity } = forecast;
  const icon = weatherIcon(code, isDay);

  const format = (value: number, options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
      // Half a degree of frost is 0, not -0.
      signDisplay: "negative",
      ...options,
    }).format(value);

  return (
    <>
      <div className="flex items-center gap-2">
        {icon && (
          <img
            src={new URL(`./icons/${icon}.svg`, import.meta.url).href}
            alt=""
            className="-my-2 -mr-1 -ml-2 size-16 shrink-0 retro:size-12"
          />
        )}
        {/* 2021: a small number next to a large icon. */}
        <p className="text-3xl font-light retro:text-base">
          {format(temperature, { style: "unit", unit: "celsius" })}
        </p>
        {isWeatherCode(code) && (
          <p className="retro:text-lg">{translate(`weather.codes.${code}`)}</p>
        )}
      </div>
      <dl className="flex flex-wrap gap-x-4 gap-y-1 retro:flex-col">
        <div className="flex gap-1">
          <dt className="text-muted-foreground retro:text-foreground">
            {translate("weather.wind")}
          </dt>
          <dd>
            {format(windSpeed, { style: "unit", unit: "meter-per-second" })}
          </dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground retro:text-foreground">
            {translate("weather.humidity")}
          </dt>
          <dd>{format(humidity / 100, { style: "percent" })}</dd>
        </div>
      </dl>
    </>
  );
}

import { formatDate, formatTime } from "@momentum/core";
import { useLocale } from "../../i18n/use-locale.ts";
import { useTime } from "./use-time.ts";

export function Clock() {
  const locale = useLocale();
  const time = useTime((now) => formatTime(now, locale));

  return (
    // 2021: 120px on a wide page, with the letters 4px closer.
    <time className="text-7xl leading-none font-light tabular-nums sm:text-8xl retro:tracking-[-0.25rem] retro:md:text-[7.5rem]">
      {time}
    </time>
  );
}

export function Today() {
  const locale = useLocale();
  const date = useTime((now) => formatDate(now, locale));

  return (
    <p className="text-lg sm:text-xl retro:text-xl retro:md:text-2xl">{date}</p>
  );
}

import { formatDate, formatTime } from "@momentum/core";
import { useTranslation } from "react-i18next";
import { useTime } from "./use-time.ts";

export function Clock() {
  const [, i18n] = useTranslation();
  const time = useTime((now) => formatTime(now, i18n.language));

  return (
    <time className="text-7xl leading-none font-light tabular-nums sm:text-8xl">
      {time}
    </time>
  );
}

export function Today() {
  const [, i18n] = useTranslation();
  const date = useTime((now) => formatDate(now, i18n.language));

  return <p className="text-lg sm:text-xl">{date}</p>;
}

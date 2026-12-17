import type { Locale } from "../storage/settings.ts";
import english from "./en.json" with { type: "json" };
import russian from "./ru.json" with { type: "json" };

export interface Quote {
  readonly quote: string;
  readonly author: string;
}

const quotes: Readonly<Record<Locale, readonly Quote[]>> = {
  en: english.quotes,
  ru: russian.quotes,
};

/** A random quote in the language, but not the previous one again. */
export function pickQuote(locale: Locale, previous?: Quote): Quote {
  const others = quotes[locale].filter(
    ({ quote }) => quote !== previous?.quote,
  );
  return others[Math.floor(Math.random() * others.length)]!;
}

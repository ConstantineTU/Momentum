import type { Locale } from "@momentum/core";
import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import english from "./en.json" with { type: "json" };
import russian from "./ru.json" with { type: "json" };

declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof english };
  }
}

/** The language to start in, before the user has chosen one. */
export const browserLocale = (language: string): Locale =>
  language.split("-")[0] === "ru" ? "ru" : "en";

export function createI18n(locale: Locale) {
  const i18n = createInstance();
  // With the strings at hand this finishes at once, without a loading state.
  void i18n.use(initReactI18next).init({
    lng: locale,
    resources: {
      en: { translation: english },
      ru: { translation: russian },
    },
    // React escapes what it renders.
    interpolation: { escapeValue: false },
  });
  return i18n;
}

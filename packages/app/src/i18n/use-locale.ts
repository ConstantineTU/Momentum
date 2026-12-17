import type { Locale } from "@momentum/core";
import { useTranslation } from "react-i18next";

/** The language of the page. LocaleProvider sets no other than these. */
export function useLocale(): Locale {
  const [, i18n] = useTranslation();
  return i18n.language as Locale;
}

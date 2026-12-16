import { settings } from "@momentum/core";
import { type ReactNode, useEffect, useState } from "react";
import { I18nextProvider } from "react-i18next";
import { useSetting } from "../platform/PlatformProvider.tsx";
import { browserLocale, createI18n } from "./i18n.ts";

export function LocaleProvider({ children }: { readonly children: ReactNode }) {
  const locale = useSetting({
    ...settings.language,
    fallback: browserLocale(navigator.language),
  });
  const [i18n] = useState(() => createI18n(locale));

  useEffect(() => {
    // i18next redraws every string even when the language stays the same.
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
    document.documentElement.lang = locale;
  }, [i18n, locale]);

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

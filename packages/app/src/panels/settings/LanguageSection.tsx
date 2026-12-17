import { localeSchema, settings } from "@momentum/core";
import { useTranslation } from "react-i18next";
import { Segments } from "../../components/Segments.tsx";
import { useLocale } from "../../i18n/use-locale.ts";
import { useSettings } from "../../platform/PlatformProvider.tsx";

export function LanguageSection() {
  const [translate] = useTranslation();
  const store = useSettings();

  return (
    <Segments
      legend={translate("settings.language")}
      name="language"
      options={localeSchema.options.map((locale) => ({
        value: locale,
        label: translate(`languages.${locale}`),
        lang: locale,
      }))}
      value={useLocale()}
      onChange={(locale) => void store.save(settings.language, locale)}
    />
  );
}

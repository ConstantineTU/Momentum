import { localeSchema, settings } from "@momentum/core";
import { useTranslation } from "react-i18next";
import { useLocale } from "../../i18n/use-locale.ts";
import { useSettings } from "../../platform/PlatformProvider.tsx";

export function LanguageSection() {
  const [translate] = useTranslation();
  const store = useSettings();
  const current = useLocale();

  return (
    <fieldset>
      <legend className="mb-2 font-medium">
        {translate("settings.language")}
      </legend>
      <div className="flex rounded-full bg-muted p-1">
        {localeSchema.options.map((locale) => (
          <label
            key={locale}
            className="relative flex h-11 flex-1 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground has-checked:bg-accent has-checked:text-foreground sm:h-7"
          >
            {/* Lies over the whole label, and so does its focus ring. */}
            <input
              type="radio"
              name="language"
              className="absolute inset-0 cursor-pointer appearance-none rounded-full"
              checked={locale === current}
              onChange={() => void store.save(settings.language, locale)}
            />
            <span lang={locale}>{translate(`languages.${locale}`)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

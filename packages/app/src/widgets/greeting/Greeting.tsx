import { maxNameLength, settings, timeOfDay } from "@momentum/core";
import { useTranslation } from "react-i18next";
import { useSettingField } from "../../stores/setting-field.ts";
import { useTime } from "../clock/use-time.ts";

export function Greeting() {
  const [translate] = useTranslation();
  const partOfDay = useTime(timeOfDay);
  const nameField = useSettingField(settings.name);

  return (
    <div className="flex max-w-full flex-wrap items-baseline justify-center gap-x-2 gap-y-1 text-2xl sm:text-3xl">
      <span>{translate(`greeting.${partOfDay}`)}</span>
      {/* Grows with the name. Firefox before 152 keeps the usual width. */}
      <input
        className="field-sizing-content h-11 max-w-full rounded-sm px-1 placeholder:text-muted-foreground sm:h-auto"
        aria-label={translate("greeting.name")}
        placeholder={translate("greeting.namePlaceholder")}
        maxLength={maxNameLength}
        autoComplete="off"
        spellCheck={false}
        onKeyDown={({ key, currentTarget }) => {
          if (key === "Enter") currentTarget.blur();
        }}
        {...nameField}
      />
    </div>
  );
}

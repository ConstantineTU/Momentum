import { looks, settings } from "@momentum/core";
import { useTranslation } from "react-i18next";
import { Segments } from "../../components/Segments.tsx";
import { useSetting, useSettings } from "../../platform/PlatformProvider.tsx";

export function LookSection() {
  const [translate] = useTranslation();
  const store = useSettings();

  return (
    <Segments
      legend={translate("settings.look")}
      name="look"
      options={looks.map((look) => ({
        value: look,
        label: translate(`looks.${look}`),
      }))}
      value={useSetting(settings.look)}
      onChange={(look) => void store.save(settings.look, look)}
    />
  );
}

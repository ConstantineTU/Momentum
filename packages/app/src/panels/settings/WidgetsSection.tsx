import { widgetVisibility } from "@momentum/core";
import { Switch } from "@momentum/ui";
import { useTranslation } from "react-i18next";
import { useSetting, useSettings } from "../../platform/PlatformProvider.tsx";
import type { WidgetDefinition } from "../../widgets/registry.ts";

export function WidgetsSection({
  widgets,
}: {
  readonly widgets: readonly WidgetDefinition[];
}) {
  const [translate] = useTranslation();

  return (
    <section>
      <h3 className="mb-1 font-medium">{translate("settings.show")}</h3>
      {widgets.map(({ id: widgetId }) => (
        <WidgetSwitch key={widgetId} widgetId={widgetId} />
      ))}
    </section>
  );
}

function WidgetSwitch({
  widgetId,
}: {
  readonly widgetId: WidgetDefinition["id"];
}) {
  const [translate] = useTranslation();
  const store = useSettings();
  const visible = useSetting(widgetVisibility[widgetId]);

  return (
    <label className="flex h-11 cursor-pointer items-center justify-between gap-4 sm:h-9">
      {translate(`widgets.${widgetId}`)}
      <Switch
        checked={visible}
        onCheckedChange={(checked) =>
          void store.save(widgetVisibility[widgetId], checked)
        }
      />
    </label>
  );
}

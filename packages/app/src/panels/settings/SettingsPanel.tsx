import type { WidgetDefinition } from "../../widgets/registry.ts";
import { LanguageSection } from "./LanguageSection.tsx";
import { WidgetsSection } from "./WidgetsSection.tsx";

export function SettingsPanel({
  widgets,
}: {
  readonly widgets: readonly WidgetDefinition[];
}) {
  return (
    <>
      <LanguageSection />
      <WidgetsSection widgets={widgets} />
    </>
  );
}

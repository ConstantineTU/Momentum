import type { RecordStore } from "@momentum/core";
import { LocaleProvider } from "./i18n/LocaleProvider.tsx";
import { Layout } from "./layout/Layout.tsx";
import { PanelHost } from "./panels/PanelHost.tsx";
import { PlatformProvider } from "./platform/PlatformProvider.tsx";
import type { ShellCapabilities } from "./platform/shell-capabilities.ts";
import type { WidgetDefinition } from "./widgets/registry.ts";

export function App({
  shell,
  settings,
  localData,
  widgets,
}: {
  readonly shell: ShellCapabilities;
  /** Both are loaded already, so that the first paint is the right one. */
  readonly settings: RecordStore;
  readonly localData: RecordStore;
  readonly widgets: readonly WidgetDefinition[];
}) {
  return (
    <PlatformProvider shell={shell} settings={settings} localData={localData}>
      <LocaleProvider>
        <PanelHost>
          <Layout widgets={widgets} />
        </PanelHost>
      </LocaleProvider>
    </PlatformProvider>
  );
}

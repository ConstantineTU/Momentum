import { AppProviders } from "./AppProviders.tsx";
import { Layout } from "./layout/Layout.tsx";
import type { Platform } from "./platform/PlatformProvider.tsx";
import type { WidgetDefinition } from "./widgets/registry.ts";

export function App({
  platform,
  widgets,
}: {
  /** Its stores are read already, so that the first paint is the right one. */
  readonly platform: Platform;
  readonly widgets: readonly WidgetDefinition[];
}) {
  return (
    <AppProviders platform={platform}>
      <Layout widgets={widgets} />
    </AppProviders>
  );
}

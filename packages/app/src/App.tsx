import { AppProviders } from "./AppProviders.tsx";
import { Layout } from "./layout/Layout.tsx";
import type { Platform } from "./platform/PlatformProvider.tsx";
import {
  type FirstPhoto,
  FirstPhotoContext,
} from "./widgets/background/first-photo.ts";
import type { WidgetDefinition } from "./widgets/registry.ts";

export function App({
  platform,
  widgets,
  firstPhoto,
}: {
  /** Its stores are read already, so that the first paint is the right one. */
  readonly platform: Platform;
  readonly widgets: readonly WidgetDefinition[];
  /** The photo of the first paint, chosen while the stores were read. */
  readonly firstPhoto?: FirstPhoto;
}) {
  return (
    <AppProviders platform={platform}>
      <FirstPhotoContext value={firstPhoto ?? null}>
        <Layout widgets={widgets} />
      </FirstPhotoContext>
    </AppProviders>
  );
}

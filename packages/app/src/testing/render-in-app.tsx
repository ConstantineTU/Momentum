import type { StorageEntries, StoragePort } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { LocaleProvider } from "../i18n/LocaleProvider.tsx";
import { PanelHost } from "../panels/PanelHost.tsx";
import { PlatformProvider } from "../platform/PlatformProvider.tsx";
import type { ShellCapabilities } from "../platform/shell-capabilities.ts";
import { createLocalData } from "../stores/local-data.ts";
import { createSettings } from "../stores/settings.ts";

/** Renders a part of the app with everything it expects around it. */
export async function renderInApp(
  children: ReactNode,
  options: {
    readonly storage?: StoragePort;
    /** What is in the storage already: settings, and data of this device. */
    readonly stored?: StorageEntries;
    readonly storedLocally?: StorageEntries;
    readonly shell?: Partial<ShellCapabilities>;
  } = {},
) {
  const storage = options.storage ?? createMemoryStorage();
  if (options.stored) await storage.sync.write(options.stored);
  if (options.storedLocally) await storage.local.write(options.storedLocally);
  const settings = createSettings(storage);
  await settings.load();
  const localData = createLocalData(storage);
  await localData.load();

  render(
    <PlatformProvider
      shell={{ linkTarget: "_self", ...options.shell }}
      settings={settings}
      localData={localData}
    >
      <LocaleProvider>
        <PanelHost>{children}</PanelHost>
      </LocaleProvider>
    </PlatformProvider>,
  );
  return { storage, settings, localData };
}

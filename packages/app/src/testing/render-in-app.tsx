import type { StorageEntries, StoragePort } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { LocaleProvider } from "../i18n/LocaleProvider.tsx";
import { PanelHost } from "../panels/PanelHost.tsx";
import { PlatformProvider } from "../platform/PlatformProvider.tsx";
import type { ShellCapabilities } from "../platform/shell-capabilities.ts";
import { createSettings } from "../stores/settings.ts";

/** Renders a part of the app with everything it expects around it. */
export async function renderInApp(
  children: ReactNode,
  options: {
    readonly storage?: StoragePort;
    readonly stored?: StorageEntries;
    readonly shell?: Partial<ShellCapabilities>;
  } = {},
) {
  const storage = options.storage ?? createMemoryStorage();
  if (options.stored) await storage.sync.write(options.stored);
  const settings = createSettings(storage);
  await settings.load();
  const shell = { linkTarget: "_self", bottomInset: "0px" } as const;

  render(
    <PlatformProvider
      shell={{ ...shell, ...options.shell }}
      settings={settings}
    >
      <LocaleProvider>
        <PanelHost>{children}</PanelHost>
      </LocaleProvider>
    </PlatformProvider>,
  );
  return { storage, settings };
}
